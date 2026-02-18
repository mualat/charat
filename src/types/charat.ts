// Types based on actual CHARAT sample.json structure

export interface CharatCategory {
  NAME: string;
  ALIAS: string;
  REVERSE: number;
  SCALE: number[];
  GROUP: string;
  EXCLUDE: string;
  ICON: number[];
  IS_SEL: number;
  IS_REV: number;
  IS_MOVE: number;
  IS_ZOOM: number;
  COLOR: string[];
  GRAD: string[];
  LAYER: string[];
  TGLAYER: string[];
  RND: number;
}

export interface CharatData {
  CATEGORY: CharatCategory[];
  LAYER: string[];
  PALLET: string[];
  CHARA?: unknown[];
  CACHE?: string;
  SWITCH?: string;
}

// Avatar part SVG data
export interface PartData {
  id: number;
  svg: {
    a?: string;  // front layer
    x?: string;  // back layer
    y?: string;  // alternate layer
  };
}

// Category state in the app
export interface CategoryState {
  partId: number;
  color: string;
  colorFrom?: string;
  colorTo?: string;
  reverse: boolean;
  tx: number;
  ty: number;
  scale: number;
}

// Avatar state - maps category name to state
export type AvatarState = Record<string, CategoryState>;

// Layer for rendering
export interface RenderLayer {
  name: string;
  url: string | null;
  zIndex: number;
}
