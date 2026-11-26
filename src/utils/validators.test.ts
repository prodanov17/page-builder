import { describe, expect, it } from "vitest";
import type { Builder, Component } from "@/types/builder";
import {
  isValidBuilder,
  isValidBuilderComponentJson,
  parseBuilderJson,
} from "./validators";

const validBuilder = (): Builder => ({
  id: "doc-test",
  name: "Test project",
  styles: { backgroundColor: "#ffffff", minHeight: "100vh" },
  components: [
    {
      id: "container-1",
      type: "container",
      props: { display: "flex", gap: "12px" },
      children: [
        {
          id: "text-1",
          type: "text",
          props: { content: "Hello", fontSize: "18px" },
        },
      ],
    },
  ],
});

describe("builder validation", () => {
  it("accepts a valid nested builder document", () => {
    const builder = validBuilder();

    expect(isValidBuilder(builder)).toBe(true);
    expect(parseBuilderJson(JSON.stringify(builder))).toEqual(builder);
  });

  it("rejects malformed JSON and unknown component types", () => {
    expect(parseBuilderJson("{not-json")).toBeNull();

    const builder = validBuilder();
    const invalid = {
      ...builder,
      components: [{ id: "script-1", type: "script", props: {} }],
    };
    expect(isValidBuilder(invalid)).toBe(false);
  });

  it("rejects duplicate component IDs", () => {
    const builder = validBuilder();
    builder.components.push({
      id: "text-1",
      type: "text",
      props: { content: "Duplicate" },
    });

    expect(isValidBuilder(builder)).toBe(false);
  });

  it("rejects nested objects in component props", () => {
    const builder = validBuilder() as unknown as Record<string, unknown>;
    const components = builder.components as Array<Record<string, unknown>>;
    components[0].props = { unsafe: { nested: true } };

    expect(isValidBuilder(builder)).toBe(false);
  });
});

describe("clipboard component validation", () => {
  const component: Component = {
    id: "component-1",
    type: "button",
    props: { text: "Continue" },
  };

  it("requires the builder clipboard marker", () => {
    expect(isValidBuilderComponentJson(JSON.stringify(component))).toBeNull();
    expect(
      isValidBuilderComponentJson(
        JSON.stringify({ ...component, __type: "builder-component" }),
      ),
    ).toEqual(component);
  });

  it("rejects invalid child component data", () => {
    expect(
      isValidBuilderComponentJson(
        JSON.stringify({
          ...component,
          __type: "builder-component",
          children: [{ id: "bad", type: "unknown", props: {} }],
        }),
      ),
    ).toBeNull();
  });
});
