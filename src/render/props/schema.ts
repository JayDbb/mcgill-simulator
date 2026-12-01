/**
 * The shape of public/data/props.json, written by tools/pipeline/props/build.ts.
 * It is separate from the world pack, so either can change without the other.
 */
export const PROPS_SCHEMA = 1;

export const PROP_TYPES = ["tree", "lamp", "bench", "bin", "rack", "bollard", "cone", "barrier"] as const;
export type PropType = (typeof PROP_TYPES)[number];

/** Appended to, never reordered: rows in props.json hold indices. "spruce" is the conifer. */
export const TREE_KINDS = ["maple", "elm", "spruce", "oak"] as const;
export type TreeKind = (typeof TREE_KINDS)[number];

/** 0: a feature mapped in OpenStreetMap. 1: artistic placement from data/props-placement.json. */
export type PropSource = 0 | 1;

/**
 * [x, z, heading, variant, size, source]. Local metres; heading as in docs/coordinates.md.
 * variant: index into TREE_KINDS for trees; 0 post-and-ring or 1 hoop row for racks;
 * 1 for a bench without a backrest; otherwise 0.
 * size: height scale for trees, hoop count for hoop rows, otherwise 1.
 */
export type PropRow = [number, number, number, number, number, PropSource];

export interface SignEntry {
  /** OSM element whose name tags give the text. */
  id: string;
  /** name:fr, else name. */
  fr: string;
  /** name:en, else name when it differs from name:fr; null when OSM gives no second name. */
  en: string | null;
  /** Where the arrow points, local metres. */
  x: number;
  z: number;
}

export interface Sign {
  x: number;
  z: number;
  heading: number;
  entries: SignEntry[];
}

export interface PropsFile {
  schema: typeof PROPS_SCHEMA;
  sources: { sourceName: string; sourceUrl: string; license: string; retrievedAt: string; sourceRevision: string; transformations: string[] }[];
  placementNotice: string;
  props: Record<PropType, PropRow[]>;
  signs: Sign[];
}
