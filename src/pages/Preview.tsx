import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchDocument } from "@/data/documentRepository";
import ExportRenderer from "@/renderer/ExportRenderer";
import type { PageDocument, SiteDocument } from "@/types/builder";

const Preview = () => {
  const { projectId, pageSlug } = useParams<{
    projectId: string;
    pageSlug?: string;
  }>();
  const [site, setSite] = useState<SiteDocument | null>(null);
  const [page, setPage] = useState<PageDocument | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!projectId) return;
    void fetchDocument(projectId)
      .then(({ document: loadedSite }) => {
        const selected = loadedSite.pages.find((candidate) => candidate.slug === pageSlug)
          ?? loadedSite.pages[0];
        setSite(loadedSite);
        setPage(selected);
        document.title = selected.seo.title || selected.name;
        const description = document.querySelector('meta[name="description"]');
        description?.setAttribute("content", selected.seo.description);
      })
      .catch(() => setFailed(true));
  }, [pageSlug, projectId]);

  if (failed) return <div className="p-8">Preview unavailable.</div>;
  if (!site || !page) return <div className="p-8">Loading preview…</div>;

  const responsiveCss = `
    @media (max-width: 1024px) { .site-preview { ${Object.entries(page.responsive.tablet ?? {}).map(([key, value]) => `${key}: ${String(value)};`).join(" ")} } }
    @media (max-width: 640px) { .site-preview { ${Object.entries(page.responsive.mobile ?? {}).map(([key, value]) => `${key}: ${String(value)};`).join(" ")} } }
  `;

  return (
    <div
      className="site-preview min-h-screen"
      style={{
        fontFamily: site.theme.fontFamily,
        color: site.theme.colors.text,
        background: site.theme.colors.background,
      }}
    >
      <style>{responsiveCss}</style>
      {site.pages.length > 1 && (
        <nav className="flex gap-4 border-b border-slate-200 bg-white px-6 py-3">
          {site.pages.map((candidate) => (
            <Link
              key={candidate.id}
              to={`/preview/${site.id}/${candidate.slug}`}
              className={candidate.id === page.id ? "font-semibold text-blue-700" : "text-slate-600"}
            >
              {candidate.name}
            </Link>
          ))}
        </nav>
      )}
      <ExportRenderer components={page.components} globalStyles={page.styles} />
    </div>
  );
};

export default Preview;
