import { useCallback } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";
import { saveDocument, syncDocument } from "@/data/documentRepository";
import { pageToBuilder } from "@/domain/siteDocument";
import ExportRenderer from "@/renderer/ExportRenderer";
import type { Builder, SiteDocument } from "@/types/builder";
import { parseSiteDocumentJson } from "@/utils/validators";

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character] ?? character,
  );

export const useDocumentActions = (
  site: SiteDocument | null,
  activePageId: string | null,
  setSite: (state: SiteDocument) => void,
  setBuilder: (state: Builder) => void,
  setActivePageId: (pageId: string) => void,
) => {
  const saveProject = useCallback(async () => {
    if (!site) return;
    try {
      saveDocument(site);
      await syncDocument(site);
      toast.success("Project saved as a new recoverable version.");
    } catch (error) {
      console.error("Remote save failed:", error);
      toast.warning("Saved to this browser; remote sync is unavailable.");
    }
  }, [site]);

  const exportAsJson = useCallback(() => {
    if (!site) return;
    const blob = new Blob([JSON.stringify(site, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${site.name || "export"}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Project exported.");
  }, [site]);

  const exportAsHtml = useCallback(() => {
    if (!site) return;
    const page = site.pages.find((candidate) => candidate.id === activePageId);
    if (!page) return;

    const tempContainer = document.createElement("div");
    document.body.appendChild(tempContainer);
    const root = createRoot(tempContainer);
    root.render(
      <ExportRenderer components={page.components} globalStyles={page.styles} />,
    );

    setTimeout(() => {
      const htmlContent = tempContainer.innerHTML;
      root.unmount();
      document.body.removeChild(tempContainer);
      const description = escapeHtml(page.seo.description);
      const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${description}">
  <title>${escapeHtml(page.seo.title || page.name)}</title>
  <style>
    :root { --color-primary: ${site.theme.colors.primary}; --color-secondary: ${site.theme.colors.secondary}; --color-background: ${site.theme.colors.background}; --color-text: ${site.theme.colors.text}; --radius: ${site.theme.borderRadius}; }
    body { margin: 0; font-family: ${site.theme.fontFamily}; }
    * { box-sizing: border-box; overflow-wrap: break-word; word-break: break-word; }
    @media (max-width: 1024px) { body { ${Object.entries(page.responsive.tablet ?? {}).map(([key, value]) => `${key}: ${String(value)};`).join(" ")} } }
    @media (max-width: 640px) { body { ${Object.entries(page.responsive.mobile ?? {}).map(([key, value]) => `${key}: ${String(value)};`).join(" ")} } }
  </style>
</head>
<body>${htmlContent}</body>
</html>`;
      const blob = new Blob([fullHtml], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${page.slug}.html`;
      anchor.click();
      URL.revokeObjectURL(url);
    }, 100);
  }, [activePageId, site]);

  const importFromJson = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result;
        if (typeof result !== "string") {
          toast.error("Could not read project file.");
          return;
        }
        const imported = parseSiteDocumentJson(result);
        if (!imported || !site) {
          toast.error("The selected file is not a valid project.");
          return;
        }
        const now = new Date().toISOString();
        const nextSite: SiteDocument = {
          ...imported,
          id: site.id,
          ownerId: site.ownerId,
          createdAt: site.createdAt,
          updatedAt: now,
        };
        setSite(nextSite);
        setActivePageId(nextSite.pages[0].id);
        setBuilder(pageToBuilder(nextSite.pages[0]));
        saveDocument(nextSite);
        toast.success("Project imported and migrated to the current schema.");
      };
      reader.onerror = () => toast.error("Could not read project file.");
      reader.readAsText(file);
    },
    [setActivePageId, setBuilder, setSite, site],
  );

  return { saveProject, exportAsJson, exportAsHtml, importFromJson };
};
