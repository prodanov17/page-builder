import { describe, expect, it } from "vitest";
import type { Builder } from "@/types/builder";
import {
  createEmptySite,
  makeUniqueSlug,
  migrateLegacyBuilder,
  slugify,
} from "./siteDocument";
import { isValidSiteDocument, migrateToCurrentSiteDocument } from "@/utils/validators";

describe("canonical site document", () => {
  it("creates a schema-versioned multi-page-ready site", () => {
    const site = createEmptySite("Portfolio", "doc-1");
    expect(site).toMatchObject({
      schemaVersion: 1,
      id: "doc-1",
      ownerId: "demo-user",
      name: "Portfolio",
    });
    expect(site.pages[0]).toMatchObject({ name: "Home", slug: "home" });
    expect(isValidSiteDocument(site)).toBe(true);
  });

  it("migrates a legacy builder without losing its component tree", () => {
    const legacy: Builder = {
      id: "legacy-1",
      name: "Old page",
      components: [{ id: "el-1", type: "text", props: { content: "Hello" } }],
      styles: { backgroundColor: "#fff" },
    };
    const migrated = migrateLegacyBuilder(legacy);
    expect(migrateToCurrentSiteDocument(legacy)).toMatchObject({
      schemaVersion: 1,
      id: legacy.id,
      name: legacy.name,
      pages: [{ id: `page-${legacy.id}`, components: legacy.components }],
    });
    expect(migrated.pages[0].components).toEqual(legacy.components);
    expect(isValidSiteDocument(migrated)).toBe(true);
  });

  it("normalizes and de-duplicates page slugs", () => {
    expect(slugify(" За нас / About Us ")).toBe("about-us");
    expect(
      makeUniqueSlug("About Us", [
        { id: "one", slug: "about-us" },
        { id: "two", slug: "about-us-2" },
      ]),
    ).toBe("about-us-3");
  });
});
