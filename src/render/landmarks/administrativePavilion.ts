/**
 * Administrative Pavilion (A) of the Royal Victoria Hospital, upper campus, modelled by hand as a
 * grey-stone institutional block: rough greystone walls, tall punched windows on four storeys, a
 * string course over the ground storey, a projecting cornice, a steep slate skirt above it and
 * slate-roofed stone gables on the long fronts (the Royal Victoria block's silhouette). No
 * lettering or signage is drawn.
 *
 * VERIFIED: the OSM outline of way/178696357 (77 corners: a long bent front with small bay and
 * turret corners on the south-east side, drawn as built) and the pack height (20.7 m). The Royal
 * Victoria's original 1893 buildings are public record as grey limestone.
 * APPROXIMATE (no photograph, and that this way is the original block is a reading, not a tag):
 * the greystone colour, the storey count and rhythm, the slate skirt and the gable spacing. The full
 * pitched roofs, the turret caps and the chimneys of the real building are NOT modelled: the outline
 * is too jagged for a cheap hip roof, so the roof is a flat lid behind the slate skirt.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type At, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { cornice, windowGrid } from "./campusBlock.ts";
import { insetRing, simplifyRing } from "./campusShared.ts";
import { eachWall } from "./stonework.ts";
import { portalDoor } from "./portalDoor.ts";
import type { Landmark } from "./landmark.ts";
import { stone } from "./weather.ts";

export const ADMIN_PAVILION_HEIGHT = { base: 4.0, storey: 3.9, roof: 20.7 } as const;

const WALL: Paint = stone("greystone", "#a09c94", 0.8);
const TRIM: Paint = stone("smooth", "#c6c1b6", 0.5);
const SLATE: Paint = { surface: "smooth", color: "#5c646e", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8884" };

const RIDGE: Paint = { surface: "smooth", color: "#8d97a3", kind: KIND.bare };
const PANE: Paint = { surface: "smooth", color: "#252b33", kind: KIND.bare };
/** The pitched slate roof: a steep lower slope, a shallower upper slope, then a flat ridge deck. */
const ROOF_TIERS = [[1.6, 3.8], [3.0, 3.4]] as const;
const SLATE_UPPER: Paint = { surface: "smooth", color: "#6a727c", kind: KIND.bare };
const FLUE: Paint = stone("greystone", "#8c8479", 0.6);

/**
 * A two-pitch slate roof that follows the whole outline: each tier steps in from the ring below, so the roof never
 * passes the wall line (the outline is too jagged for a cheap hip, but a ring inset works at these widths).
 * Returns the top ring, where the chimneys stand.
 */
function slateRoof(kit: Kit, outline: readonly P2[], eave: number): { ring: P2[]; top: number } {
  let ring = ccw(simplifyRing(outline, 2.5));
  let y = eave;
  ROOF_TIERS.forEach(([inset, rise], tier) => {
    const next = insetRing(ring, inset);
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length;
      const out = edgeWall(a, ring[j]!).out;
      kit.quad([[a[0], y, a[1]], [ring[j]![0], y, ring[j]![1]], [next[j]![0], y + rise, next[j]![1]], [next[i]![0], y + rise, next[i]![1]]],
        [out[0], 0.7, out[1]], tier === 0 ? SLATE : SLATE_UPPER);
    });
    ring = next;
    y += rise;
  });
  kit.cap(ring, y, RIDGE);
  return { ring, top: y };
}

/** A stone chimney stack with a pale cap, standing on the roof deck. */
function chimney(kit: Kit, s: number, d: number, y: number): void {
  kit.box(s - 0.7, s + 0.7, d - 0.5, d + 0.5, y - 0.4, y + 3.6, FLUE, null);
  kit.box(s - 0.85, s + 0.85, d - 0.65, d + 0.65, y + 3.6, y + 3.95, TRIM, TRIM);
}

/**
 * The entrance: a two-storey stone porch projecting from the wall with a pointed-arch door, under a tall stone gable
 * with a window, so the longest front has a gabled centre.
 */
function entrance(kit: Kit, wall: Wall, u: number, roof: number): void {
  const half = 3.3;
  const depth = 2.3;
  const poly = ccw([onWall(wall, u - half, 0), onWall(wall, u + half, 0), onWall(wall, u + half, depth), onWall(wall, u - half, depth)]);
  const top = ADMIN_PAVILION_HEIGHT.base + 4.4;
  kit.prism(poly, "ground", top, WALL, TRIM);
  const face: Wall = { origin: onWall(wall, 0, depth), along: wall.along, out: wall.out };
  portalDoor(kit, face, u, 2.4, 2.9, TRIM, "#3b3d40");
  kit.slab(face, u - half - 0.2, u + half + 0.2, top - 0.1, top + 0.4, 0.2, TRIM);
  gablet(kit, wall, u - 4.3, u + 4.3, roof + 0.4, 6.4, 3.4);
}

/**
 * A slate-roofed gable on a wall: a stone triangle in the wall plane and the two roof slopes running back
 * `depth` to the ridge, closed at the back by a slate gable end (6 triangles), so it reads as a small gabled roof seated on
 * the deck and not as two loose fins when seen from above or behind.
 */
function gablet(kit: Kit, wall: Wall, u0: number, u1: number, y: number, rise: number, depth: number): void {
  const mid = (u0 + u1) / 2;
  const at = (u: number, h: number, out: number): At => {
    const [s, d] = onWall(wall, u, out);
    return [s, h, d];
  };
  const facing: At = [wall.out[0], 0, wall.out[1]];
  kit.triangle([at(u0, y, 0.25), at(u1, y, 0.25), at(mid, y + rise, 0.25)], facing, WALL);
  kit.quad([at(u0, y, 0.3), at(mid, y + rise, 0.3), at(mid, y + rise, -depth), at(u0, y, -depth)], [-wall.along[0], 1, -wall.along[1]], SLATE);
  kit.quad([at(u1, y, 0.3), at(mid, y + rise, 0.3), at(mid, y + rise, -depth), at(u1, y, -depth)], [wall.along[0], 1, wall.along[1]], SLATE);
  kit.triangle([at(u0, y, -depth), at(u1, y, -depth), at(mid, y + rise, -depth)], [-wall.out[0], 0, -wall.out[1]], SLATE);
  // A pale ridge cap along the top (two thin quads in an inverted V), stone bargeboards up the front, and a dormer-like
  // tall light in the gable face, so the gable reads as a dormer front and not as a bare tent.
  const cap = (side: number): void => {
    kit.quad([at(mid, y + rise + 0.14, 0.34), at(mid + side * 0.2, y + rise - 0.22, 0.34), at(mid + side * 0.2, y + rise - 0.22, -depth), at(mid, y + rise + 0.14, -depth)],
      [side * wall.along[0], 1, side * wall.along[1]], RIDGE);
  };
  cap(-1);
  cap(1);
  for (const [a, b, side] of [[u0, mid, 1], [u1, mid, -1]] as const) {
    kit.quad([at(a, y, 0.33), at(b, y + rise, 0.33), at(b, y + rise - 0.45, 0.33), at(a + side * 0.4, y, 0.33)], facing, TRIM);
  }
  const half = Math.min(0.55, (u1 - u0) * 0.14);
  kit.panel(wall, mid - half - 0.18, mid + half + 0.18, y + 0.8, y + rise * 0.55 + 0.2, 0.27, TRIM);
  kit.panel(wall, mid - half, mid + half, y + 1, y + rise * 0.55, 0.29, PANE);
}

/**
 * How far a ray from (x, z) along (dx, dz) travels inside the outline before it meets a wall, so a gablet on a wing
 * never reaches through to the far side (a narrow wing used to let the slate planes stick out past the parapet).
 */
function roomBehind(outline: readonly P2[], x: number, z: number, dx: number, dz: number): number {
  let best = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i]!;
    const b = outline[(i + 1) % outline.length]!;
    const ex = b[0] - a[0];
    const ez = b[1] - a[1];
    const denom = dx * ez - dz * ex;
    if (Math.abs(denom) < 1e-9) continue;
    const t = ((a[0] - x) * ez - (a[1] - z) * ex) / denom;
    const u = ((a[0] - x) * dz - (a[1] - z) * dx) / denom;
    if (t > 0.05 && u >= 0 && u <= 1) best = Math.min(best, t);
  }
  return best;
}

export const administrativePavilion: Landmark = {
  name: "administrative-pavilion",
  replaces: ["way/178696357"],
  build(kit: Kit) {
    kit.frame("administrative-pavilion");
    const building = kit.world.buildings.find((b) => b.id === "way/178696357");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([
      outline.reduce((n, p) => n + p[0], 0) / outline.length,
      outline.reduce((n, p) => n + p[1], 0) / outline.length,
    ]);
    const { base, storey, roof } = ADMIN_PAVILION_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    // The main front: the longest wall (26 m, facing south-south-west); the porch takes its middle.
    const walls: (Wall & { length: number })[] = [];
    eachWall(outline, (wall) => walls.push(wall));
    const front = walls.reduce((best, w) => (w.length > best.length ? w : best), walls[0]!);
    const isFront = (wall: Wall): boolean => wall.origin[0] === front.origin[0] && wall.origin[1] === front.origin[1];
    const door = front.length / 2;
    windowGrid(kit, outline, {
      height: roof, base, storey, bay: 5.0, fill: 0.4, paneHeight: 2.3, sill: 0.9, frame: "#3b3d40", lit: 0.4,
      minWall: 6, groundPane: { fill: 0.5, sill: 0.4, head: base - 0.5 },
      skip: (wall, u, k) => isFront(wall) && Math.abs(u - door) < 4 && k <= 1,
    });
    eachWall(outline, (wall) => {
      if (wall.length < 3.5) return;
      kit.panel(wall, 0.05, wall.length - 0.05, base - 0.15, base + 0.25, 0.12, TRIM);
      // Slate-roofed gables on the long fronts (the skirt roof is built once, from the whole outline, below).
      if (wall.length < 12) return;
      const count = Math.floor(wall.length / 22) + 1;
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        // Depth of the roof behind the gable: 5 m at most, and never within 0.6 m of the far wall (checked at both eaves and the ridge).
        const room = Math.min(...[u - 3.6, u, u + 3.6].map((v) => {
          const [px, pz] = onWall(wall, v, 0);
          return roomBehind(outline, px, pz, -wall.out[0], -wall.out[1]);
        }));
        const depth = Math.min(5, room - 0.6);
        if (depth >= 2.5 && !(isFront(wall) && Math.abs(u - wall.length / 2) < 8)) gablet(kit, wall, u - 3.4, u + 3.4, roof + 0.4, 6.0, depth);
      }
    });
    cornice(kit, outline, roof, TRIM, 0.45, 3.5);
    // Steep slate skirt behind the cornice: one mitred ring inside the wall line, then a flat deck (a pitched attic seen from the street).
    const { ring, top } = slateRoof(kit, outline, roof);
    entrance(kit, front, door, roof);
    // Chimneys on the long edges of the ridge deck, spread round the ring (at most eight).
    const stacks: { at: P2; len: number }[] = [];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len >= 9) stacks.push({ at: [a[0] + (b[0] - a[0]) * 0.35, a[1] + (b[1] - a[1]) * 0.35], len });
      if (len >= 16) stacks.push({ at: [a[0] + (b[0] - a[0]) * 0.8, a[1] + (b[1] - a[1]) * 0.8], len });
    });
    const step = Math.max(1, Math.ceil(stacks.length / 8));
    stacks.forEach((st, i) => {
      if (i % step === 0) chimney(kit, st.at[0], st.at[1], top);
    });
  },
};
