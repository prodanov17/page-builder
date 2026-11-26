import { createHash } from "node:crypto";
import postgres from "postgres";
import type { SiteDocument } from "../../types/builder";
import { isValidSiteDocument } from "../../utils/validators";

const connectionString = process.env.DATABASE_URL;
const sql = connectionString
  ? postgres(connectionString, { max: 5, idle_timeout: 20 })
  : null;

let schemaPromise: Promise<void> | null = null;

const database = () => {
  if (!sql) {
    throw new Error(
      "DATABASE_URL is not configured. The browser cache remains available offline.",
    );
  }
  return sql;
};

export const ensureDatabase = async () => {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const db = database();
      await db`
        CREATE TABLE IF NOT EXISTS projects (
          id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          name TEXT NOT NULL,
          document JSONB NOT NULL,
          current_version INTEGER NOT NULL DEFAULT 1,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await db`
        CREATE TABLE IF NOT EXISTS project_versions (
          project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
          version INTEGER NOT NULL,
          document JSONB NOT NULL,
          checksum TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (project_id, version)
        )
      `;
      await db`
        CREATE INDEX IF NOT EXISTS projects_owner_updated_idx
        ON projects(owner_id, updated_at DESC)
      `;
    })();
  }
  return schemaPromise;
};

const canonicalize = (value: unknown, root = false): unknown => {
  if (Array.isArray(value)) return value.map((item) => canonicalize(item));
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !(root && key === "updatedAt"))
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, canonicalize(item)]),
  );
};

const checksum = (document: SiteDocument) => {
  // Timestamps are metadata, not user content; opening an unchanged project
  // must not manufacture a new recoverable version.
  const versionedContent = JSON.stringify(canonicalize(document, true));
  return createHash("sha256").update(versionedContent).digest("hex");
};

const assertDocument = (value: unknown): SiteDocument => {
  if (!isValidSiteDocument(value)) throw new Error("Invalid site document.");
  return value;
};

export const listProjects = async (ownerId: string) => {
  await ensureDatabase();
  const db = database();
  return db<
    Array<{
      id: string;
      name: string;
      lastModified: string;
      pageCount: number;
      currentVersion: number;
    }>
  >`
    SELECT id,
           name,
           updated_at::text AS "lastModified",
           jsonb_array_length(document->'pages') AS "pageCount",
           current_version AS "currentVersion"
    FROM projects
    WHERE owner_id = ${ownerId}
    ORDER BY updated_at DESC
  `;
};

export const getProject = async (ownerId: string, id: string) => {
  await ensureDatabase();
  const db = database();
  const rows = await db<
    Array<{ document: SiteDocument; version: number }>
  >`
    SELECT document, current_version AS version
    FROM projects
    WHERE id = ${id} AND owner_id = ${ownerId}
  `;
  return rows[0] ?? null;
};

export const createProject = async (
  ownerId: string,
  input: unknown,
) => {
  const document = { ...assertDocument(input), ownerId };
  await ensureDatabase();
  const db = database();
  const digest = checksum(document);
  return db.begin(async (transaction) => {
    const inserted = await transaction<
      Array<{ document: SiteDocument; version: number }>
    >`
      INSERT INTO projects (id, owner_id, name, document, current_version, created_at, updated_at)
      VALUES (
        ${document.id}, ${ownerId}, ${document.name},
        ${transaction.json(document)}, 1,
        ${document.createdAt}, ${document.updatedAt}
      )
      ON CONFLICT (id) DO NOTHING
      RETURNING document, current_version AS version
    `;
    if (!inserted[0]) throw new Error("A project with this ID already exists.");
    await transaction`
      INSERT INTO project_versions (project_id, version, document, checksum)
      VALUES (${document.id}, 1, ${transaction.json(document)}, ${digest})
    `;
    return inserted[0];
  });
};

export const saveProjectVersion = async (
  ownerId: string,
  input: unknown,
) => {
  const document = { ...assertDocument(input), ownerId };
  await ensureDatabase();
  const db = database();
  const digest = checksum(document);

  return db.begin(async (transaction) => {
    const current = await transaction<
      Array<{ version: number; checksum: string }>
    >`
      SELECT p.current_version AS version, v.checksum
      FROM projects p
      JOIN project_versions v
        ON v.project_id = p.id AND v.version = p.current_version
      WHERE p.id = ${document.id} AND p.owner_id = ${ownerId}
      FOR UPDATE OF p
    `;
    if (!current[0]) throw new Error("Project not found.");

    if (current[0].checksum === digest) {
      return { document, version: current[0].version };
    }

    const version = current[0].version + 1;
    await transaction`
      INSERT INTO project_versions (project_id, version, document, checksum)
      VALUES (
        ${document.id}, ${version}, ${transaction.json(document)}, ${digest}
      )
    `;
    await transaction`
      UPDATE projects
      SET name = ${document.name},
          document = ${transaction.json(document)},
          current_version = ${version},
          updated_at = ${document.updatedAt}
      WHERE id = ${document.id} AND owner_id = ${ownerId}
    `;
    return { document, version };
  });
};

export const deleteProject = async (ownerId: string, id: string) => {
  await ensureDatabase();
  const db = database();
  const rows = await db<Array<{ id: string }>>`
    DELETE FROM projects
    WHERE id = ${id} AND owner_id = ${ownerId}
    RETURNING id
  `;
  return rows.length > 0;
};

export const listProjectVersions = async (ownerId: string, id: string) => {
  await ensureDatabase();
  const db = database();
  return db<
    Array<{ version: number; checksum: string; createdAt: string }>
  >`
    SELECT v.version, v.checksum, v.created_at::text AS "createdAt"
    FROM project_versions v
    JOIN projects p ON p.id = v.project_id
    WHERE v.project_id = ${id} AND p.owner_id = ${ownerId}
    ORDER BY v.version DESC
  `;
};

export const restoreProject = async (
  ownerId: string,
  id: string,
  version: number,
) => {
  await ensureDatabase();
  const db = database();
  const rows = await db<Array<{ document: SiteDocument }>>`
    SELECT v.document
    FROM project_versions v
    JOIN projects p ON p.id = v.project_id
    WHERE v.project_id = ${id}
      AND v.version = ${version}
      AND p.owner_id = ${ownerId}
  `;
  if (!rows[0]) throw new Error("Project version not found.");
  const restored = {
    ...rows[0].document,
    updatedAt: new Date().toISOString(),
  };
  return saveProjectVersion(ownerId, restored);
};
