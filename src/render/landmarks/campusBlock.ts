/**
 * Lean shared pieces for the campus-coverage-5 buildings (Genome, Les Cours Mont-Royal, the New
 * Residence Hall, Pavillon S, the Administrative Pavilion and the Neuro): a window grid whose panes
 * are single flat quads, flat string courses, a cornice and a rooftop plant box. Nothing here is
 * lettering or a logo.
 */
import type { Kit, P2, Paint, Wall } from "./kit.ts";
import { eachWall, opening } from "./stonework.ts";

export interface GridSpec {
  /** Roof height above the datum. */
  height: number;
  /** Height of the ground storey, then of every storey above it. */
  base: number;
  storey: number;
  /** Target window spacing along a wall, in metres. */
  bay: number;
  /** Pane width as a share of the bay, and height and sill above the floor of an upper storey. */
  fill: number;
  paneHeight: number;
  sill: number;
  frame: string;
  lit: number;
  /** A flat strip under every upper window (a spandrel or a sill course). */
  spandrel?: Paint;
  /** Draw the spandrel as one strip along the whole wall per storey, not one under each window (half the quads). */
  spandrelStrip?: boolean;
  /** A flat strip at each floor line. */
  band?: Paint;
  /** Walls shorter than this get no windows. */
  minWall?: number;
  /** A taller, wider pane on the ground storey (shopfront, lobby glazing). */
  groundPane?: { fill: number; sill: number; head: number };
  /** The top storeys (from the top) left out of the grid, for an attic or a plant floor. */
  attic?: number;
  /** Return true to leave a window out. */
  skip?: (wall: Wall, u: number, storey: number) => boolean;
}

/** Windows, spandrels and floor lines on every wall of a positively wound outline. */
export function windowGrid(kit: Kit, outline: readonly P2[], spec: GridSpec): void {
  const min = spec.minWall ?? 3;
  const floors = Math.max(1, Math.floor((spec.height - spec.base - 1.2) / spec.storey) + 1 - (spec.attic ?? 0));
  eachWall(outline, (wall) => {
    if (wall.length < min) return;
    const n = Math.max(1, Math.round(wall.length / spec.bay));
    const bay = wall.length / n;
    for (let k = 0; k < floors; k++) {
      const floor = k === 0 ? 0 : spec.base + (k - 1) * spec.storey;
      if (spec.band && k > 0) kit.panel(wall, 0.05, wall.length - 0.05, floor - 0.2, floor + 0.2, 0.06, spec.band);
      if (spec.spandrel && spec.spandrelStrip && k > 0) {
        kit.panel(wall, 0.05, wall.length - 0.05, floor + spec.sill - 0.9, floor + spec.sill, 0.05, spec.spandrel);
      }
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * bay;
        if (spec.skip?.(wall, u, k)) continue;
        if (k === 0 && spec.groundPane) {
          const g = spec.groundPane;
          opening(kit, wall, u, floor + g.sill, floor + g.head, bay * g.fill, { lit: spec.lit + 0.2, frame: spec.frame });
          continue;
        }
        const y0 = floor + spec.sill;
        if (spec.spandrel && !spec.spandrelStrip) kit.panel(wall, u - bay * spec.fill / 2, u + bay * spec.fill / 2, y0 - 0.9, y0, 0.05, spec.spandrel);
        opening(kit, wall, u, y0, y0 + spec.paneHeight, bay * spec.fill, { lit: spec.lit, frame: spec.frame });
      }
    }
  });
}

/** Even-odd test in frame coordinates. */
export function inside(poly: readonly P2[], [s, d]: P2): boolean {
  let hit = false;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    if ((a[1] > d) !== (b[1] > d) && s < ((b[0] - a[0]) * (d - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  });
  return hit;
}

/**
 * A plant box standing on the roof near the outline's middle, shrunk until its corners and sides are
 * well inside the outline. Returns false when no spot fits.
 */
export function penthouse(kit: Kit, outline: readonly P2[], roof: number, rise: number, half: readonly [number, number],
  wall: Paint, top: Paint, at?: P2): boolean {
  const cs = at?.[0] ?? outline.reduce((n, p) => n + p[0], 0) / outline.length;
  const cd = at?.[1] ?? outline.reduce((n, p) => n + p[1], 0) / outline.length;
  for (let scale = 1; scale > 0.3; scale -= 0.1) {
    const hs = half[0] * scale;
    const hd = half[1] * scale;
    const pad = 2.5;
    const probes: P2[] = [];
    for (const ds of [-hs - pad, 0, hs + pad]) for (const dd of [-hd - pad, 0, hd + pad]) probes.push([cs + ds, cd + dd]);
    if (!probes.every((p) => inside(outline, p))) continue;
    kit.box(cs - hs, cs + hs, cd - hd, cd + hd, roof, roof + rise, wall, top);
    return true;
  }
  return false;
}

/** A projecting cornice and a low parapet round the whole roof. */
export function cornice(kit: Kit, outline: readonly P2[], roof: number, trim: Paint, depth = 0.4, minWall = 3): void {
  eachWall(outline, (wall) => {
    if (wall.length < minWall) return;
    kit.slab(wall, 0, wall.length, roof - 0.7, roof + 0.45, depth, trim);
  });
}
