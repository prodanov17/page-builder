import type {
  Builder,
  PageDocument,
  SiteDocument,
  ThemeTokens,
} from "@/types/builder";

export const CURRENT_SCHEMA_VERSION = 1 as const;

export const DEFAULT_PAGE_STYLES = {
  backgroundColor: "#ffffff",
  padding: "0",
  margin: "0",
  minHeight: "calc(100vh - 40px)",
  border: "1px solid #eee",
};

export const DEFAULT_THEME: ThemeTokens = {
  colors: {
    primary: "#2563eb",
    secondary: "#475569",
    background: "#ffffff",
    text: "#0f172a",
  },
  fontFamily: "Inter, system-ui, sans-serif",
  borderRadius: "0.5rem",
};

export const createDocumentId = () => `doc-${crypto.randomUUID()}`;
export const createPageId = () => `page-${crypto.randomUUID()}`;

export const slugify = (value: string) => {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug || "page";
};

export const makeUniqueSlug = (
  desired: string,
  pages: Pick<PageDocument, "id" | "slug">[],
  excludedPageId?: string,
) => {
  const base = slugify(desired);
  const used = new Set(
    pages.filter((page) => page.id !== excludedPageId).map((page) => page.slug),
  );
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
};

export const createEmptyPage = (
  name = "Home",
  slug = "home",
  id = createPageId(),
): PageDocument => ({
  id,
  name,
  slug,
  seo: { title: name, description: "" },
  components: [],
  styles: { ...DEFAULT_PAGE_STYLES },
  responsive: {},
});

export const createEmptySite = (
  name = "New Project",
  id = createDocumentId(),
  ownerId = "demo-user",
): SiteDocument => {
  const now = new Date().toISOString();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id,
    ownerId,
    name,
    pages: [createEmptyPage()],
    theme: structuredClone(DEFAULT_THEME),
    assets: [],
    createdAt: now,
    updatedAt: now,
  };
};

export const pageToBuilder = (page: PageDocument): Builder => ({
  id: page.id,
  name: page.name,
  components: page.components,
  styles: page.styles,
});

export const mergeBuilderIntoPage = (
  page: PageDocument,
  builder: Builder,
): PageDocument => ({
  ...page,
  name: builder.name,
  components: builder.components,
  styles: builder.styles,
});

export const migrateLegacyBuilder = (builder: Builder): SiteDocument => {
  const site = createEmptySite(builder.name, builder.id);
  return {
    ...site,
    pages: [
      {
        ...createEmptyPage(builder.name, "home", `page-${builder.id}`),
        components: builder.components,
        styles: builder.styles,
        seo: { title: builder.name, description: "" },
      },
    ],
  };
};
