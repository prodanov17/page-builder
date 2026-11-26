import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SiteDocument } from "@/types/builder";
import {
  createEmptyDocument,
  createNewDocument,
  deleteDocument,
  getAllDocuments,
  loadDocument,
  saveDocument,
  syncDocument,
} from "./documentRepository";

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>();

  get length() {
    return this.values.size;
  }

  clear() {
    this.values.clear();
  }

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  key(index: number) {
    return [...this.values.keys()][index] ?? null;
  }

  removeItem(key: string) {
    this.values.delete(key);
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }
}

describe("document repository", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", new MemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("creates, indexes, and loads a project", () => {
    const project = createNewDocument("Portfolio");

    expect(loadDocument(project.id)).toEqual(project);
    expect(getAllDocuments()).toEqual([
      expect.objectContaining({ id: project.id, name: "Portfolio" }),
    ]);
  });

  it("updates one index entry when the project is saved again", () => {
    const project = createNewDocument("First name");
    saveDocument({ ...project, name: "Updated name" });

    expect(getAllDocuments()).toHaveLength(1);
    expect(getAllDocuments()[0].name).toBe("Updated name");
  });

  it("keeps a supplied ID when resetting project content", () => {
    const reset = createEmptyDocument("Portfolio", "doc-existing");

    expect(reset.id).toBe("doc-existing");
    expect(reset.schemaVersion).toBe(1);
    expect(reset.pages).toHaveLength(1);
    expect(reset.pages[0].components).toEqual([]);
  });

  it("rejects invalid documents instead of persisting them", () => {
    const invalid = {
      id: "doc-invalid",
      name: "Invalid",
      styles: {},
      components: [{ id: "bad", type: "script", props: {} }],
    } as unknown as SiteDocument;

    expect(() => saveDocument(invalid)).toThrow(
      "Cannot save an invalid site document.",
    );
    expect(loadDocument("doc-invalid")).toBeNull();
  });

  it("ignores a corrupt index and deletes project data safely", () => {
    localStorage.setItem("builder_projects_index", "not-json");
    expect(getAllDocuments()).toEqual([]);

    const project = createNewDocument("Temporary");
    deleteDocument(project.id);
    expect(loadDocument(project.id)).toBeNull();
    expect(getAllDocuments()).toEqual([]);
  });

  it("promotes an offline-created project when remote sync becomes available", async () => {
    const project = createNewDocument("Offline project");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Project not found." }), {
          status: 404,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ document: project, version: 1 }), {
          status: 201,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(syncDocument(project)).resolves.toMatchObject({ version: 1 });
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/projects",
      expect.objectContaining({ method: "PUT" }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/projects",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
