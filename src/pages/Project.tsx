import { useCallback, useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import ComponentPalette from "@/components/CommandPallette";
import EditorLayout from "@/components/EditorLayout";
import TopMenubar from "@/components/Menubar";
import PageTabs from "@/components/PageTabs";
import PropertiesEditor from "@/components/PropertiesEditor";
import Sidebar from "@/components/Sidebar";
import {
  deleteDocument,
  fetchDocument,
  removeDocument,
  saveDocument,
  syncDocument,
} from "@/data/documentRepository";
import {
  createEmptyPage,
  makeUniqueSlug,
  mergeBuilderIntoPage,
  pageToBuilder,
} from "@/domain/siteDocument";
import { useAutoSave } from "@/hooks/useAutoSave";
import useBuilder from "@/hooks/useBuilder";
import { useBrowserZoom } from "@/hooks/useBrowserZoom";
import { useDocumentActions } from "@/hooks/useDocumentActions";
import { useGlobalKeybinds } from "@/hooks/useGlobalKeybinds";
import CanvasRenderer from "@/renderer/CanvasRenderer";
import type {
  Component,
  ComponentType,
  PageProperties,
  SiteDocument,
} from "@/types/builder";
import {
  copyComponent,
  findComponentAndParent,
  pasteComponent,
  regenerateIds,
} from "@/utils/utility";

function Project() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [projectExists, setProjectExists] = useState<boolean | null>(null);
  const [site, setSite] = useState<SiteDocument | null>(null);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const { zoomIn, zoomOut, resetZoom } = useBrowserZoom();
  const {
    builder,
    setBuilder,
    addComponent: addBuilderComponent,
    removeComponent: removeBuilderComponent,
    updateComponent: updateBuilderComponent,
    updateChildPlacement,
    updatePageProperties,
    canUndo,
    canRedo,
    undo,
    redo,
    setStyles,
    moveComponent,
    renameComponent,
  } = useBuilder();

  const [showPanels, setShowPanels] = useState({
    sidebar: true,
    properties: true,
    topbar: true,
  });
  const canvasRef = useRef<HTMLDivElement>(null);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [targetParentIdForNewComponent, setTargetParentIdForNewComponent] = useState<string | null>(null);
  const [showDebugInfo, setShowDebugInfo] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    void fetchDocument(projectId)
      .then(({ document }) => {
        if (cancelled) return;
        const firstPage = document.pages[0];
        setSite(document);
        setActivePageId(firstPage.id);
        setBuilder(pageToBuilder(firstPage));
        setProjectExists(true);
      })
      .catch(() => {
        if (!cancelled) setProjectExists(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, setBuilder]);

  // The existing editor remains page-focused; this commits its state into the site model.
  useEffect(() => {
    if (!builder || !activePageId || builder.id !== activePageId) return;
    setSite((current) => {
      if (!current) return current;
      const pageIndex = current.pages.findIndex((page) => page.id === activePageId);
      if (pageIndex < 0) return current;
      const mergedPage = mergeBuilderIntoPage(current.pages[pageIndex], builder);
      if (JSON.stringify(mergedPage) === JSON.stringify(current.pages[pageIndex])) {
        return current;
      }
      const pages = [...current.pages];
      pages[pageIndex] = mergedPage;
      return { ...current, pages };
    });
  }, [activePageId, builder]);

  const persistSite = useCallback(async (document: SiteDocument) => {
    saveDocument(document);
    await syncDocument(document);
  }, []);
  const { status, savedAt } = useAutoSave(site, persistSite);

  const { saveProject, exportAsJson, exportAsHtml, importFromJson } =
    useDocumentActions(
      site,
      activePageId,
      setSite,
      setBuilder,
      setActivePageId,
    );

  const activePage = site?.pages.find((page) => page.id === activePageId) ?? null;

  const selectPage = useCallback(
    (pageId: string) => {
      const page = site?.pages.find((candidate) => candidate.id === pageId);
      if (!page) return;
      setActivePageId(page.id);
      setBuilder(pageToBuilder(page));
      setSelectedComponentId(null);
      setTargetParentIdForNewComponent(null);
    },
    [setBuilder, site],
  );

  const addPage = useCallback(() => {
    if (!site) return;
    const pageNumber = site.pages.length + 1;
    const name = `Page ${pageNumber}`;
    const page = createEmptyPage(
      name,
      makeUniqueSlug(name, site.pages),
    );
    setSite({ ...site, pages: [...site.pages, page] });
    setActivePageId(page.id);
    setBuilder(pageToBuilder(page));
    setSelectedComponentId(null);
  }, [setBuilder, site]);

  const removePage = useCallback(
    (pageId: string) => {
      if (!site || site.pages.length === 1) return;
      const page = site.pages.find((candidate) => candidate.id === pageId);
      if (!page || !window.confirm(`Delete the page “${page.name}”?`)) return;
      const pages = site.pages.filter((candidate) => candidate.id !== pageId);
      setSite({ ...site, pages });
      if (activePageId === pageId) {
        setActivePageId(pages[0].id);
        setBuilder(pageToBuilder(pages[0]));
      }
    },
    [activePageId, setBuilder, site],
  );

  const restoreSite = useCallback(
    (document: SiteDocument) => {
      setSite(document);
      setActivePageId(document.pages[0].id);
      setBuilder(pageToBuilder(document.pages[0]));
      setSelectedComponentId(null);
    },
    [setBuilder],
  );

  const handleDeleteProject = useCallback(async () => {
    if (!projectId || !window.confirm("Delete this project and all remote versions?")) return;
    try {
      await removeDocument(projectId);
    } catch {
      deleteDocument(projectId);
      toast.warning("Removed the local copy; the backend was unavailable.");
    }
    navigate("/projects");
  }, [navigate, projectId]);

  const handleSelectComponent = useCallback((id: string) => {
    setSelectedComponentId(id);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedComponentId(null);
    setTargetParentIdForNewComponent(null);
  }, []);

  const handleAddComponent = useCallback(
    (type: ComponentType, defaultProps = {}) => {
      if (!builder) return;
      const component: Omit<Component, "id"> = {
        type,
        props: defaultProps,
        children: type === "container" ? [] : undefined,
      };
      let parentId = targetParentIdForNewComponent ?? undefined;
      if (!parentId && selectedComponentId) {
        const result = findComponentAndParent(builder.components, selectedComponentId);
        if (result?.node.type === "container") parentId = result.node.id;
        else if (result?.parent) parentId = result.parent.id;
      }
      addBuilderComponent(regenerateIds(component), parentId);
      setTargetParentIdForNewComponent(null);
    },
    [addBuilderComponent, builder, selectedComponentId, targetParentIdForNewComponent],
  );

  const findComponent = (component: Component, id: string | null): Component | null => {
    if (!id) return null;
    if (component.id === id) return component;
    for (const child of component.children ?? []) {
      const found = findComponent(child, id);
      if (found) return found;
    }
    return null;
  };
  const selectedComponent =
    builder?.components.map((component) => findComponent(component, selectedComponentId)).find(Boolean) ?? null;

  const duplicateComponent = useCallback(() => {
    if (!builder || !selectedComponentId) return;
    const result = findComponentAndParent(builder.components, selectedComponentId);
    if (!result) return;
    const duplicate = regenerateIds(result.node);
    addBuilderComponent(duplicate, result.parent?.id);
    toast.success(`Duplicated “${duplicate.name || duplicate.type}”.`);
  }, [addBuilderComponent, builder, selectedComponentId]);

  const deleteComponent = useCallback(() => {
    if (!selectedComponentId) return;
    removeBuilderComponent(selectedComponentId);
    setSelectedComponentId(null);
  }, [removeBuilderComponent, selectedComponentId]);

  const cutComponent = useCallback(() => {
    if (!selectedComponent) return;
    copyComponent(selectedComponent);
    removeBuilderComponent(selectedComponent.id);
    setSelectedComponentId(null);
  }, [removeBuilderComponent, selectedComponent]);

  const paste = useCallback(async () => {
    const component = await pasteComponent();
    if (component) addBuilderComponent(component);
    else toast.error("No valid component found on the clipboard.");
  }, [addBuilderComponent]);

  useGlobalKeybinds({
    selectedComponent,
    newPage: addPage,
    undo,
    redo,
    removeComponent: removeBuilderComponent,
    save: saveProject,
    addComponent: addBuilderComponent,
    clearSelection: handleClearSelection,
    setShowDebugInfo,
    duplicateComponent,
  });

  const updatePageMetadata = useCallback(
    (properties: PageProperties) => {
      if (!site || !activePage) return;
      const slug = makeUniqueSlug(
        properties.slug ?? activePage.slug,
        site.pages,
        activePage.id,
      );
      setSite({
        ...site,
        pages: site.pages.map((page) =>
          page.id === activePage.id
            ? {
                ...page,
                slug,
                seo: properties.seo ?? page.seo,
                responsive: properties.responsive ?? page.responsive,
              }
            : page,
        ),
      });
      updatePageProperties({ name: properties.name });
    },
    [activePage, site, updatePageProperties],
  );

  if (projectExists === null) return <div className="flex h-screen items-center justify-center">Loading project…</div>;
  if (projectExists === false) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-slate-50 p-4 text-center">
        <h1 className="mb-2 text-3xl font-bold text-slate-800">Project not found</h1>
        <p className="mb-6 text-slate-600">No remote or cached copy is available.</p>
        <Link to="/projects" className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white">Go to projects</Link>
      </div>
    );
  }
  if (!builder || !site || !activePage || !activePageId) return <div>Loading builder…</div>;

  return (
    <div className="app-container">
      <EditorLayout
        showPanels={showPanels}
        menubar={
          <TopMenubar
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onZoomReset={resetZoom}
            onPreviewPage={() => navigate(`/preview/${site.id}/${activePage.slug}`)}
            showPanels={showPanels}
            setShowPanels={setShowPanels}
            onDuplicate={duplicateComponent}
            onCopy={() => selectedComponent && copyComponent(selectedComponent)}
            onPaste={paste}
            onCut={cutComponent}
            onDelete={deleteComponent}
            onDeleteProject={handleDeleteProject}
            onUndo={undo}
            onRedo={redo}
            canUndo={canUndo}
            onNewPage={addPage}
            canRedo={canRedo}
            onExportJson={exportAsJson}
            onExportHtml={exportAsHtml}
            onImport={importFromJson}
            onSave={saveProject}
          />
        }
        topbar={<ComponentPalette saveStatus={status} savedAt={savedAt} onAddComponent={handleAddComponent} />}
        sidebar={
          <Sidebar
            components={builder.components}
            selectedId={selectedComponentId}
            onSelect={handleSelectComponent}
            onRemove={removeBuilderComponent}
            onAddPrebuilt={(component) => addBuilderComponent(regenerateIds(component))}
            onMove={moveComponent}
            onRename={renameComponent}
          />
        }
        canvas={
          <div className="flex h-full min-h-0 flex-col">
            <PageTabs
              site={site}
              activePageId={activePageId}
              onSelect={selectPage}
              onAdd={addPage}
              onRemove={removePage}
              onRestore={restoreSite}
            />
            <div className="min-h-0 flex-1">
              <CanvasRenderer
                ref={canvasRef}
                components={builder.components}
                globalStyles={builder.styles}
                onSelectComponent={handleSelectComponent}
                selectedComponentId={selectedComponentId}
                unselectComponent={() => setSelectedComponentId(null)}
                onAddComponentRequestToContainer={(id) => {
                  setTargetParentIdForNewComponent(id);
                  setSelectedComponentId(id);
                }}
                updateChildPlacement={updateChildPlacement}
                isEditorMode
              />
            </div>
          </div>
        }
        properties={
          <PropertiesEditor
            key={selectedComponent?.id || activePage.id}
            component={selectedComponent}
            onUpdateComponent={updateBuilderComponent}
            onRemoveComponent={removeBuilderComponent}
            pageStyles={builder.styles}
            onUpdatePageStyles={(styles) => setStyles(styles as Record<string, string | number>)}
            pageProperties={{ name: activePage.name, slug: activePage.slug, seo: activePage.seo, responsive: activePage.responsive }}
            siteTheme={site.theme}
            onUpdateTheme={(theme) => setSite({ ...site, theme })}
            onUpdatePageProperties={updatePageMetadata}
            onRenameComponent={renameComponent}
          />
        }
      />
      {showDebugInfo && (
        <pre className="fixed bottom-0 left-0 z-[1000] max-h-40 w-full overflow-auto bg-black/80 p-2 text-[10px] text-white">
          <button onClick={() => {
            void navigator.clipboard.writeText(JSON.stringify(site, null, 2));
            setCopySuccess(true);
            setTimeout(() => setCopySuccess(false), 2000);
          }}><Copy size={12} /> {copySuccess ? "Copied!" : "Copy state"}</button>
          {JSON.stringify(site, null, 2)}
        </pre>
      )}
    </div>
  );
}

export default Project;
