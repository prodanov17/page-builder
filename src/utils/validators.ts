import type {
  Builder,
  Component,
  ComponentProps,
  ComponentType,
  PageDocument,
  ResponsiveStyleMap,
  SiteDocument,
  StyleMap,
} from "@/types/builder";
import { migrateLegacyBuilder } from "@/domain/siteDocument";

const COMPONENT_TYPES = new Set<ComponentType>([
  "button",
  "input",
  "container",
  "text",
  "image",
  "icon",
]);

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_COMPONENT_DEPTH = 20;
const MAX_COMPONENT_COUNT = 2_000;
const MAX_PROPERTIES_PER_COMPONENT = 100;
const MAX_PAGES = 100;
const MAX_ASSETS = 1_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const hasOnlySafeKeys = (value: Record<string, unknown>) =>
  Object.keys(value).every((key) => !UNSAFE_KEYS.has(key));

const isComponentProps = (value: unknown): value is ComponentProps => {
  if (!isRecord(value) || !hasOnlySafeKeys(value)) return false;
  const entries = Object.entries(value);
  if (entries.length > MAX_PROPERTIES_PER_COMPONENT) return false;

  if (!entries.every(([, propValue]) =>
    ["string", "number", "boolean", "undefined"].includes(typeof propValue) ||
    propValue === null,
  )) return false;

  const safeUrl = (candidate: unknown) => {
    if (candidate === undefined || candidate === null || candidate === "") return true;
    if (typeof candidate !== "string") return false;
    const normalized = candidate.trim().toLowerCase();
    return normalized.startsWith("/") || normalized.startsWith("#") ||
      normalized.startsWith("https://") || normalized.startsWith("http://") ||
      normalized.startsWith("mailto:") || normalized.startsWith("tel:");
  };
  return safeUrl(value.href) && safeUrl(value.src) &&
    safeUrl(value.backgroundImage) && safeUrl(value.formAction);
};

const isComponent = (
  value: unknown,
  seenIds: Set<string>,
  count: { value: number },
  depth: number,
): value is Component => {
  if (!isRecord(value) || !hasOnlySafeKeys(value)) return false;
  if (depth > MAX_COMPONENT_DEPTH || ++count.value > MAX_COMPONENT_COUNT) {
    return false;
  }

  if (
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    value.id.length > 200 ||
    seenIds.has(value.id) ||
    typeof value.type !== "string" ||
    !COMPONENT_TYPES.has(value.type as ComponentType) ||
    !isComponentProps(value.props)
  ) {
    return false;
  }
  seenIds.add(value.id);

  if (value.name !== undefined && typeof value.name !== "string") return false;

  if (value.placement !== undefined) {
    if (!isRecord(value.placement) || !hasOnlySafeKeys(value.placement)) {
      return false;
    }
    if (
      value.placement.order !== undefined &&
      typeof value.placement.order !== "number"
    ) {
      return false;
    }
    if (
      value.placement.alignSelf !== undefined &&
      typeof value.placement.alignSelf !== "string"
    ) {
      return false;
    }
  }

  if (value.children !== undefined) {
    if (!Array.isArray(value.children)) return false;
    if (
      !value.children.every((child) =>
        isComponent(child, seenIds, count, depth + 1),
      )
    ) {
      return false;
    }
  }

  if (value.responsive !== undefined && !isResponsiveStyleMap(value.responsive)) {
    return false;
  }

  return true;
};

const isStyleMap = (value: unknown): value is StyleMap =>
  isRecord(value) &&
  hasOnlySafeKeys(value) &&
  Object.keys(value).length <= MAX_PROPERTIES_PER_COMPONENT &&
  Object.values(value).every(
    (styleValue) =>
      typeof styleValue === "string" || typeof styleValue === "number",
  );

const isResponsiveStyleMap = (value: unknown): value is ResponsiveStyleMap => {
  if (!isRecord(value) || !hasOnlySafeKeys(value)) return false;
  if (Object.keys(value).some((key) => key !== "tablet" && key !== "mobile")) {
    return false;
  }
  return [value.tablet, value.mobile].every(
    (styles) => styles === undefined || isStyleMap(styles),
  );
};

export const isValidBuilder = (value: unknown): value is Builder => {
  if (!isRecord(value) || !hasOnlySafeKeys(value)) return false;
  if (
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    value.id.length > 200 ||
    typeof value.name !== "string" ||
    value.name.length === 0 ||
    value.name.length > 200 ||
    !Array.isArray(value.components) ||
    !isRecord(value.styles) ||
    !hasOnlySafeKeys(value.styles)
  ) {
    return false;
  }

  if (
    !Object.values(value.styles).every(
      (styleValue) =>
        typeof styleValue === "string" || typeof styleValue === "number",
    )
  ) {
    return false;
  }

  const seenIds = new Set<string>();
  const count = { value: 0 };
  return value.components.every((component) =>
    isComponent(component, seenIds, count, 0),
  );
};

const isPageDocument = (value: unknown): value is PageDocument => {
  if (!isRecord(value) || !hasOnlySafeKeys(value)) return false;
  if (
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    typeof value.name !== "string" ||
    value.name.length === 0 ||
    typeof value.slug !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.slug) ||
    !isRecord(value.seo) ||
    typeof value.seo.title !== "string" ||
    typeof value.seo.description !== "string" ||
    !Array.isArray(value.components) ||
    !isStyleMap(value.styles) ||
    !isResponsiveStyleMap(value.responsive)
  ) {
    return false;
  }

  const seenIds = new Set<string>();
  const count = { value: 0 };
  return value.components.every((component) =>
    isComponent(component, seenIds, count, 0),
  );
};

export const isValidSiteDocument = (value: unknown): value is SiteDocument => {
  if (!isRecord(value) || !hasOnlySafeKeys(value)) return false;
  if (
    value.schemaVersion !== 1 ||
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    typeof value.ownerId !== "string" ||
    value.ownerId.length === 0 ||
    typeof value.name !== "string" ||
    value.name.length === 0 ||
    !Array.isArray(value.pages) ||
    value.pages.length === 0 ||
    value.pages.length > MAX_PAGES ||
    !isRecord(value.theme) ||
    !isRecord(value.theme.colors) ||
    typeof value.theme.colors.primary !== "string" ||
    typeof value.theme.colors.secondary !== "string" ||
    typeof value.theme.colors.background !== "string" ||
    typeof value.theme.colors.text !== "string" ||
    typeof value.theme.fontFamily !== "string" ||
    typeof value.theme.borderRadius !== "string" ||
    !Array.isArray(value.assets) ||
    value.assets.length > MAX_ASSETS ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  ) {
    return false;
  }

  const pageIds = new Set<string>();
  const slugs = new Set<string>();
  for (const page of value.pages) {
    if (
      !isPageDocument(page) ||
      pageIds.has(page.id) ||
      slugs.has(page.slug)
    ) {
      return false;
    }
    pageIds.add(page.id);
    slugs.add(page.slug);
  }

  return value.assets.every(
    (asset) =>
      isRecord(asset) &&
      typeof asset.id === "string" &&
      typeof asset.name === "string" &&
      typeof asset.url === "string" &&
      typeof asset.mimeType === "string" &&
      typeof asset.size === "number",
  );
};

export const migrateToCurrentSiteDocument = (
  value: unknown,
): SiteDocument | null => {
  if (isValidSiteDocument(value)) return value;
  if (isValidBuilder(value)) return migrateLegacyBuilder(value);
  return null;
};

export const parseSiteDocumentJson = (
  jsonString: string,
): SiteDocument | null => {
  try {
    return migrateToCurrentSiteDocument(JSON.parse(jsonString) as unknown);
  } catch {
    return null;
  }
};

export const parseBuilderJson = (jsonString: string): Builder | null => {
  try {
    const parsed: unknown = JSON.parse(jsonString);
    return isValidBuilder(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

/** Parses the clipboard format and removes its marker without mutating input. */
export const isValidBuilderComponentJson = (
  jsonString: string,
): Component | null => {
  try {
    const parsed: unknown = JSON.parse(jsonString);
    if (!isRecord(parsed) || parsed.__type !== "builder-component") return null;

    const candidate = { ...parsed };
    delete candidate.__type;
    const seenIds = new Set<string>();
    const count = { value: 0 };
    return isComponent(candidate, seenIds, count, 0) ? candidate : null;
  } catch {
    return null;
  }
};
