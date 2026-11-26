import { describe, expect, it } from "vitest";
import { createEmptySite } from "@/domain/siteDocument";

describe.runIf(Boolean(process.env.DATABASE_URL))(
  "PostgreSQL project version repository",
  () => {
    it("persists, versions, restores, and deletes a project", async () => {
      const repository = await import("./postgresProjectRepository");
      const ownerId = "integration-test-user";
      const site = createEmptySite(
        "Integration test",
        `test-${crypto.randomUUID()}`,
        ownerId,
      );

      try {
        const created = await repository.createProject(ownerId, site);
        expect(created.version).toBe(1);

        const timestampOnly = await repository.saveProjectVersion(ownerId, {
          ...site,
          updatedAt: new Date(Date.now() + 1_000).toISOString(),
        });
        expect(timestampOnly.version).toBe(1);

        const changed = {
          ...site,
          pages: site.pages.map((page) => ({
            ...page,
            seo: { ...page.seo, description: "Version two" },
          })),
          updatedAt: new Date(Date.now() + 2_000).toISOString(),
        };
        const saved = await repository.saveProjectVersion(ownerId, changed);
        expect(saved.version).toBe(2);

        const versions = await repository.listProjectVersions(ownerId, site.id);
        expect(versions.map((version) => version.version)).toEqual([2, 1]);

        const restored = await repository.restoreProject(ownerId, site.id, 1);
        expect(restored.version).toBe(3);
        expect(restored.document.pages[0].seo.description).toBe("");
      } finally {
        await repository.deleteProject(ownerId, site.id);
      }
    });
  },
);
