import { useState } from "react";
import { History, Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  fetchProjectVersions,
  restoreProjectVersion,
} from "@/data/documentRepository";
import type { SiteDocument } from "@/types/builder";
import { toast } from "sonner";

interface PageTabsProps {
  site: SiteDocument;
  activePageId: string;
  onSelect: (pageId: string) => void;
  onAdd: () => void;
  onRemove: (pageId: string) => void;
  onRestore: (site: SiteDocument) => void;
}

const PageTabs = ({
  site,
  activePageId,
  onSelect,
  onAdd,
  onRemove,
  onRestore,
}: PageTabsProps) => {
  const [showVersions, setShowVersions] = useState(false);
  const [versions, setVersions] = useState<
    Array<{ version: number; createdAt: string; checksum: string }>
  >([]);
  const [loading, setLoading] = useState(false);

  const openVersions = async () => {
    setShowVersions(true);
    setLoading(true);
    try {
      const result = await fetchProjectVersions(site.id);
      setVersions(result.versions);
    } catch {
      toast.error("Version history requires the configured backend.");
    } finally {
      setLoading(false);
    }
  };

  const restore = async (version: number) => {
    if (!window.confirm(`Restore version ${version} as a new version?`)) return;
    try {
      const result = await restoreProjectVersion(site.id, version);
      onRestore(result.document);
      setShowVersions(false);
      toast.success(`Version ${version} restored.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Restore failed.");
    }
  };

  return (
    <div className="relative flex items-center gap-1 border-b border-slate-200 bg-white px-2 py-1.5">
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
        {site.pages.map((page) => (
          <div
            key={page.id}
            className={`group flex shrink-0 items-center rounded-md text-sm ${
              page.id === activePageId
                ? "bg-blue-100 text-blue-800"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <button className="px-3 py-1.5" onClick={() => onSelect(page.id)}>
              {page.name}
              <span className="ml-1 text-xs opacity-60">/{page.slug}</span>
            </button>
            {site.pages.length > 1 && (
              <button
                aria-label={`Delete ${page.name}`}
                className="mr-1 rounded p-1 opacity-0 hover:bg-red-100 hover:text-red-700 group-hover:opacity-100"
                onClick={() => onRemove(page.id)}
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        ))}
      </div>
      <button
        className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
        onClick={onAdd}
        title="Add page"
      >
        <Plus size={16} />
      </button>
      <button
        className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
        onClick={openVersions}
        title="Version history"
      >
        <History size={16} />
      </button>

      {showVersions && (
        <div className="absolute right-2 top-11 z-50 w-80 rounded-lg border border-slate-200 bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">Version history</h3>
            <button
              className="text-sm text-slate-500 hover:text-slate-900"
              onClick={() => setShowVersions(false)}
            >
              Close
            </button>
          </div>
          {loading ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : versions.length === 0 ? (
            <p className="text-sm text-slate-500">No remote versions yet.</p>
          ) : (
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {versions.map((version, index) => (
                <div
                  key={version.version}
                  className="flex items-center justify-between rounded border border-slate-100 p-2"
                >
                  <div>
                    <p className="text-sm font-medium">
                      Version {version.version}{index === 0 ? " (current)" : ""}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(version.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {index > 0 && (
                    <button
                      className="rounded p-1.5 text-blue-700 hover:bg-blue-50"
                      title="Restore as a new version"
                      onClick={() => restore(version.version)}
                    >
                      <RotateCcw size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PageTabs;
