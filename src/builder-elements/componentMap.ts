import type { ComponentType as ReactComponentType } from "react";
import type { BuilderElementProps, ComponentType } from "@/types/builder";
import ButtonElement from "./ButtonElement";
import ContainerElement from "./ContainerElement";
import IconElement from "./IconElement";
import ImageElement from "./ImageElement";
import InputElement from "./InputElement";
import TextElement from "./TextElement";

export const componentMap: Record<
  ComponentType,
  ReactComponentType<BuilderElementProps>
> = {
  button: ButtonElement,
  text: TextElement,
  image: ImageElement,
  container: ContainerElement,
  input: InputElement,
  icon: IconElement,
};
