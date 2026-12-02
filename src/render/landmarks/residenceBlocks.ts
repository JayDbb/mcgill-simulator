/**
 * Shared pieces of the three residences north-west of Forbes Field (Molson Hall, McConnell Hall and
 * Bishop Mountain Hall): outline lookup in the stadium's grid, rotated boxes for roof plant, and a
 * floor-by-floor window pattern from flat quads only (2 triangles a window).
 */
import { KIND } from "../facades/geometry.ts";
import { MOLSON_AXIS } from "./athleticsFrame.ts";
import { onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { eachWall } from "./stonework.ts";

export const DARK_GLASS_FRAME = "#3d3f45";
export const PARAPET: Paint = { surface: "smooth", color: "#c9c5bb" };
export const BAND: Paint = { surface: "smooth", color: "#d3cfc4", kind: KIND.bare };
export const PLANT: Paint = { surface: "smooth", color: "#b9b6ad" };

/** Starts the landmark's frame in the stadium's grid and returns the building's outline and centre. */
export function startResidence(kit: Kit, name: string, wayId: string): { outline: P2[]; centre: P2 } {
  kit.frame(name, MOLSON_AXIS);
  const building = kit.world.buildings.find((b) => b.id === wayId)!;
  const outline = kit.outline(building);
  const centre: P2 = [
    outline.reduce((n, p) => n + p[0], 0) / outline.length,
    outline.reduce((n, p) => n + p[1], 0) / outline.length,
  ];
  kit.datum = kit.ground(centre);
  return { outline, centre };
}

/** A rectangle centred on `at`, long side along `dir`, as a polygon for `kit.prism`. */
export function rotBox(at: P2, dir: P2, halfLong: number, halfWide: number): P2[] {
  const [a, b]: [number, number] = [dir[0], dir[1]];
  const n: P2 = [-b, a];
  return ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([k, m]) => [
    at[0] + a * halfLong * k + n[0] * halfWide * m,
    at[1] + b * halfLong * k + n[1] * halfWide * m,
  ] as P2);
}

/** Direction (unit) and length of the longest side of an outline, and the midpoint of that side. */
export function longestSide(outline: readonly P2[]): { dir: P2; length: number } {
  let best = { dir: [1, 0] as P2, length: 0 };
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length > best.length) best = { dir: [(b[0] - a[0]) / length, (b[1] - a[1]) / length], length };
  });
  return best;
}

export interface FloorPattern {
  storeys: number;
  floor: number;
  /** Height of the first sill above the ground floor. */
  sill: number;
  /** Window height, and the width of one window; the bay is `bay` wide. */
  high: number;
  width: number;
  bay: number;
  lit: number;
  /** Two panes a bay, split by a pale mullion panel. */
  pairs?: boolean;
  /** Continuous ribbon: the window fills the bay (minus `gap`) and `width` is ignored. */
  ribbon?: boolean;
}

/** Rows of windows on every wall longer than a bay, with a pale spandrel band at each floor line. */
export function floors(kit: Kit, outline: readonly P2[], pattern: FloorPattern, skip?: (wall: Wall, u: number) => boolean): void {
  eachWall(outline, (wall) => {
    if (wall.length < pattern.bay * 0.9) return;
    const count = Math.max(1, Math.floor((wall.length - 0.8) / pattern.bay));
    const step = wall.length / count;
    for (let level = 0; level < pattern.storeys; level++) {
      const y0 = pattern.sill + level * pattern.floor;
      if (level > 0) kit.panel(wall, 0.15, wall.length - 0.15, y0 - 0.75, y0 - 0.4, 0.07, BAND);
      for (let k = 0; k < count; k++) {
        const u = (k + 0.5) * step;
        if (kit.ground(onWall(wall, u)) > y0 - 0.3 || skip?.(wall, u)) continue;
        const width = pattern.ribbon ? step - 0.5 : pattern.width;
        const spec = { lit: pattern.lit, surround: null, frame: DARK_GLASS_FRAME };
        if (pattern.pairs) {
          kit.panel(wall, u - width * 1.25, u + width * 1.25, y0 - 0.12, y0 + pattern.high + 0.12, 0.05, BAND);
          for (const side of [-1, 1]) kit.window(wall, u + side * width * 0.58, y0, y0 + pattern.high, width, spec);
        } else kit.window(wall, u, y0, y0 + pattern.high, width, spec);
      }
    }
  });
}

/** A parapet coping of pale concrete all round the roof edge. */
export function parapet(kit: Kit, outline: readonly P2[], y: number): void {
  eachWall(outline, (wall) => kit.slab(wall, 0, wall.length, y - 0.1, y + 0.55, 0.2, PARAPET));
}

const GLASS: Paint = { surface: "smooth", color: "#2d3238", kind: KIND.bare };

/**
 * A flat-canopied entrance of two glazed doors on the wall that faces `toward` (a point in the frame)
 * best among those long enough: a deep slab canopy on two posts and a pale step at the foot.
 */
export function entrance(kit: Kit, outline: readonly P2[], toward: P2): void {
  let best: { wall: Wall & { length: number }; score: number } | null = null;
  eachWall(outline, (wall) => {
    if (wall.length < 4) return;
    const mid = onWall(wall, wall.length / 2);
    const to: P2 = [toward[0] - mid[0], toward[1] - mid[1]];
    const score = (wall.out[0] * to[0] + wall.out[1] * to[1]) / (Math.hypot(...to) || 1);
    if (!best || score > best.score) best = { wall, score };
  });
  if (!best) return;
  const { wall } = best as { wall: Wall & { length: number } };
  const mid = wall.length / 2;
  const g = kit.ground(onWall(wall, mid, 1));
  const y = Math.max(0.1, kit.ground(onWall(wall, mid)) + 0.1);
  kit.slab(wall, mid - 2.4, mid + 2.4, y + 3.1, y + 3.45, 2.2, PARAPET);
  for (const side of [-1, 1]) kit.slab(wall, mid + side * 2.2 - 0.15, mid + side * 2.2 + 0.15, Math.min(g, y) - 0.3, y + 3.1, 2.05, PLANT);
  for (const side of [-1, 1]) kit.panel(wall, mid + side * 0.95 - 0.8, mid + side * 0.95 + 0.8, y, y + 2.5, 0.12, GLASS);
  kit.panel(wall, mid - 0.1, mid + 0.1, y, y + 2.5, 0.14, PLANT);
  kit.slab(wall, mid - 2.0, mid + 2.0, Math.min(g, y) - 0.4, y, 1.5, BAND);
}
