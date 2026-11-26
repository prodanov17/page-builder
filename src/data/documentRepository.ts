import { createEmptySite } from "@/domain/siteDocument";
import type { SiteDocument } from "@/types/builder";
import {
  isValidSiteDocument,
  migrateToCurrentSiteDocument,
} from "@/utils/validators";

const INDEX_KEY = "builder_projects_index";
const DOCUMENT_KEY_PREFIX = "builder_doc_";

export interface ProjectMetadata {
  id: string;
  name: string;
  lastModified: string;
  pageCount?: number;
  currentVersion?: number;
}

export interface PersistedProject {
  document: SiteDocument;
  version: number;
}

const isProjectMetadata = (value: unknown): value is ProjectMetadata => {
  if (typeof value !== "object" || value === null) return false;
  const metadata = value as Record<string, unknown>;
  return (
    typeof metadata.id === "string" &&
    typeof metadata.name === "string" &&
    typeof metadata.lastModified === "string"
  );
};

const getIndex = (): ProjectMetadata[] => {
  const indexJson = localStorage.getItem(INDEX_KEY);
  if (!indexJson) return [];
  try {
    const parsed: unknown = JSON.parse(indexJson);
    return Array.isArray(parsed) ? parsed.filter(isProjectMetadata) : [];
  } catch {
    return [];
  }
};

const saveIndex = (index: ProjectMetadata[]) => {
  localStorage.setItem(INDEX_KEY, JSON.stringify(index));
};

const cacheMetadata = (document: SiteDocument, version?: number) => {
  const index = getIndex();
  const metadata: ProjectMetadata = {
    id: document.id,
    name: document.name,
    lastModified: document.updatedAt,
    pageCount: document.pages.length,
    currentVersion: version,
  };
  const existingIndex = index.findIndex((project) => project.id === document.id);
  if (existingIndex >= 0) index[existingIndex] = metadata;
  else index.push(metadata);
  saveIndex(index);
};

export const createDocumentId = () => `doc-${crypto.randomUUID()}`;

export const createEmptyDocument = (
  name = "New Project",
  id = createDocumentId(),
): SiteDocument => createEmptySite(name, id);

/** Writes the offline cache. Remote persistence is handled by syncDocument. */
export const saveDocument = (document: SiteDocument, version?: number): void => {
  if (!isValidSiteDocument(document)) {
    throw new Error("Cannot save an invalid site document.");
  }
  localStorage.setItem(
    `${DOCUMENT_KEY_PREFIX}${document.id}`,
    JSON.stringify(document),
  );
  cacheMetadata(document, version);
};

/** Reads and transparently migrates legacy single-page documents. */
export const loadDocument = (id: string): SiteDocument | null => {
  const documentJson = localStorage.getItem(`${DOCUMENT_KEY_PREFIX}${id}`);
  if (!documentJson) return null;
  try {
    const migrated = migrateToCurrentSiteDocument(
      JSON.parse(documentJson) as unknown,
    );
    if (migrated) saveDocument(migrated);
    return migrated;
  } catch {
    return null;
  }
};

export const getAllDocuments = (): ProjectMetadata[] =>
  getIndex().sort(
    (a, b) =>
      new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime(),
  );

export const createNewDocument = (name = "New Project"): SiteDocument => {
  const document = createEmptyDocument(name);
  saveDocument(document);
  return document;
};

export const deleteDocument = (id: string): void => {
  localStorage.removeItem(`${DOCUMENT_KEY_PREFIX}${id}`);
  saveIndex(getIndex().filter((project) => project.id !== id));
};

const parseJsonResponse = async <T>(response: Response): Promise<T> => {
  const body = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (!response.ok) {
    throw new Error(body?.error ?? `Request failed with ${response.status}.`);
  }
  if (!body) throw new Error("The server returned an empty response.");
  return body;
};

export const syncDocument = async (
  document: SiteDocument,
): Promise<PersistedProject> => {
  const nextDocument = { ...document, updatedAt: new Date().toISOString() };
  saveDocument(nextDocument);
  let response = await fetch("/api/projects", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ document: nextDocument }),
  });
  // A project created while offline has no server row yet. Its first successful
  // synchronization promotes the cached document to the remote source of truth.
  if (response.status === 404) {
    response = await fetch("/api/projects", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ document: nextDocument }),
    });
  }
  const result = await parseJsonResponse<PersistedProject>(response);
  saveDocument(result.document, result.version);
  return result;
};

export const createRemoteDocument = async (
  document: SiteDocument,
): Promise<PersistedProject> => {
  saveDocument(document);
  const response = await fetch("/api/projects", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ document }),
  });
  const result = await parseJsonResponse<PersistedProject>(response);
  saveDocument(result.document, result.version);
  return result;
};

export const fetchDocument = async (id: string): Promise<PersistedProject> => {
  try {
    const response = await fetch(`/api/projects?id=${encodeURIComponent(id)}`);
    const result = await parseJsonResponse<PersistedProject>(response);
    saveDocument(result.document, result.version);
    return result;
  } catch (error) {
    const cached = loadDocument(id);
    if (cached) return { document: cached, version: 0 };
    throw error;
  }
};

export const fetchAllDocuments = async (): Promise<ProjectMetadata[]> => {
  try {
    const response = await fetch("/api/projects");
    const result = await parseJsonResponse<{ projects: ProjectMetadata[] }>(
      response,
    );
    return result.projects;
  } catch {
    return getAllDocuments();
  }
};

export const removeDocument = async (id: string): Promise<void> => {
  const response = await fetch(`/api/projects?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  await parseJsonResponse<{ deleted: boolean }>(response);
  deleteDocument(id);
};

export const fetchProjectVersions = async (id: string) => {
  const response = await fetch(
    `/api/project-versions?projectId=${encodeURIComponent(id)}`,
  );
  return parseJsonResponse<{
    versions: Array<{ version: number; createdAt: string; checksum: string }>;
  }>(response);
};

export const restoreProjectVersion = async (id: string, version: number) => {
  const response = await fetch("/api/project-versions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ projectId: id, version }),
  });
  const result = await parseJsonResponse<PersistedProject>(response);
  saveDocument(result.document, result.version);
  return result;
};
