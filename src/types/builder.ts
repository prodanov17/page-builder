export type ComponentType =
  | "button"
  | "input"
  | "container"
  | "text"
  | "image"
  | "icon";

export type AlignSelfType =
  | "auto"
  | "flex-start"
  | "flex-end"
  | "center"
  | "baseline"
  | "stretch";

export type ComponentPropValue =
  | string
  | number
  | boolean
  | null
  | undefined;

/** Canonical properties understood by builder elements. */
export interface ComponentProps {
  [key: string]: ComponentPropValue;
  margin?: string;
  padding?: string;
  width?: string;
  height?: string;
  minHeight?: string;
  text?: string;
  content?: string;
  label?: string;
  placeholder?: string;
  name?: string;
  src?: string;
  alt?: string;
  altText?: string;
  color?: string;
  backgroundColor?: string;
  backgroundImage?: string;
  border?: string;
  borderColor?: string;
  borderRadius?: string;
  fontSize?: string;
  fontWeight?: string | number;
  lineHeight?: string | number;
  letterSpacing?: string | number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  textAlign?: "left" | "center" | "right" | "justify";
  textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  display?: "flex" | "block" | "grid" | "inline-flex";
  flexDirection?: "row" | "column" | "row-reverse" | "column-reverse";
  alignItems?: string;
  justifyContent?: string;
  gap?: string;
  objectFit?: "fill" | "contain" | "cover" | "none" | "scale-down";
  position?: "static" | "relative" | "absolute" | "fixed" | "sticky";
  top?: string | number;
  left?: string | number;
  right?: string | number;
  bottom?: string | number;
  kind?: "text" | "email" | "password" | "number" | "checkbox" | "radio";
  size?: number;
  strokeWidth?: number;
  __setAsBackground?: boolean;
  __restoreFromBackground?: boolean;
  __wasBackground?: boolean;
  background?: boolean;
  href?: string;
  target?: "_self" | "_blank";
  rel?: string;
  semanticTag?: "p" | "span" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
  formAction?: string;
  formMethod?: "get" | "post";
}

export interface ChildPlacement {
  order?: number;
  alignSelf?: AlignSelfType;
}

export interface Component {
  id: string;
  name?: string;
  type: ComponentType;
  props: ComponentProps;
  placement?: ChildPlacement;
  children?: Component[];
  responsive?: ResponsiveStyleMap;
}

export interface Builder {
  id: string;
  name: string;
  components: Component[];
  styles: Record<string, string | number>;
}

export type PropsType = ComponentProps;

export interface SeoMetadata {
  title: string;
  description: string;
}

export type StyleValue = string | number;
export type StyleMap = Record<string, StyleValue>;

export interface ResponsiveStyleMap {
  tablet?: StyleMap;
  mobile?: StyleMap;
}

export interface PageDocument {
  id: string;
  name: string;
  slug: string;
  seo: SeoMetadata;
  components: Component[];
  styles: StyleMap;
  responsive: ResponsiveStyleMap;
}

export interface ThemeTokens {
  colors: {
    primary: string;
    secondary: string;
    background: string;
    text: string;
  };
  fontFamily: string;
  borderRadius: string;
}

export interface AssetReference {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
}

export interface SiteDocument {
  schemaVersion: 1;
  id: string;
  ownerId: string;
  name: string;
  pages: PageDocument[];
  theme: ThemeTokens;
  assets: AssetReference[];
  createdAt: string;
  updatedAt: string;
}

export interface PageProperties {
  name: string;
  slug?: string;
  seo?: SeoMetadata;
  responsive?: ResponsiveStyleMap;
}

/** Shared renderer contract for both editor and exported output. */
export interface BuilderElementProps {
  id: string;
  props: ComponentProps;
  children?: Component[];
  placement?: ChildPlacement;
  onSelect?: (id: string) => void;
  isSelected?: boolean;
  selectedComponentId?: string | null;
  onAddComponentRequest?: (id: string) => void;
  updateChildPlacement?: (
    childId: string,
    placement: Partial<ChildPlacement>,
  ) => void;
  isEditorMode?: boolean;
}
