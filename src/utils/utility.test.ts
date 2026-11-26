import { describe, expect, it } from "vitest";
import type { Component } from "@/types/builder";
import {
  findComponentAndParent,
  parseComponentFromJson,
  regenerateIds,
} from "./utility";

const componentTree = (): Component => ({
  id: "root",
  type: "container",
  props: { display: "flex" },
  children: [
    {
      id: "child",
      type: "text",
      props: { content: "Nested" },
    },
  ],
});

describe("component tree utilities", () => {
  it("regenerates every ID without mutating the source tree", () => {
    const source = componentTree();
    const regenerated = regenerateIds(source);

    expect(regenerated.id).not.toBe(source.id);
    expect(regenerated.children?.[0].id).not.toBe(source.children?.[0].id);
    expect(source.id).toBe("root");
    expect(source.children?.[0].id).toBe("child");
  });

  it("finds nested components and their parent", () => {
    const source = componentTree();
    const result = findComponentAndParent([source], "child");

    expect(result?.node.id).toBe("child");
    expect(result?.parent?.id).toBe("root");
    expect(result?.index).toBe(0);
  });

  it("parses clipboard components and assigns fresh IDs", () => {
    const source = componentTree();
    const parsed = parseComponentFromJson(
      JSON.stringify({ ...source, __type: "builder-component" }),
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.id).not.toBe("root");
    expect(parsed?.children?.[0].id).not.toBe("child");
  });
});
