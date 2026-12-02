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
import { onWall, type At, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { cornice, windowGrid } from "./campusBlock.ts";
import { skirtRoof } from "./campusShared.ts";
import { eachWall } from "./stonework.ts";
import type { Landmark } from "./landmark.ts";
import { stone } from "./weather.ts";

export const ADMIN_PAVILION_HEIGHT = { base: 4.0, storey: 3.9, roof: 20.7 } as const;

const WALL: Paint = stone("greystone", "#a09c94", 0.8);
const TRIM: Paint = stone("smooth", "#c6c1b6", 0.5);
const SLATE: Paint = { surface: "smooth", color: "#5c646e", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8884" };

const RIDGE: Paint = { surface: "smooth", color: "#8d97a3", kind: KIND.bare };
const PANE: Paint = { surface: "smooth", color: "#252b33", kind: KIND.bare };
const SKIRT_RISE = 2.6;
const SKIRT_IN = 1.6;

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
    windowGrid(kit, outline, {
      height: roof, base, storey, bay: 3.8, fill: 0.42, paneHeight: 2.3, sill: 0.9, frame: "#3b3d40", lit: 0.4,
      minWall: 3.5, groundPane: { fill: 0.5, sill: 0.4, head: base - 0.5 },
    });
    eachWall(outline, (wall) => {
      if (wall.length < 3.5) return;
      kit.panel(wall, 0.05, wall.length - 0.05, base - 0.15, base + 0.25, 0.12, TRIM);
      // Slate-roofed gables on the long fronts (the skirt roof is built once, from the whole outline, below).
      if (wall.length < 12) return;
      const count = Math.floor(wall.length / 14) + 1;
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        // Depth of the roof behind the gable: 5 m at most, and never within 0.6 m of the far wall (checked at both eaves and the ridge).
        const room = Math.min(...[u - 3.6, u, u + 3.6].map((v) => {
          const [px, pz] = onWall(wall, v, 0);
          return roomBehind(outline, px, pz, -wall.out[0], -wall.out[1]);
        }));
        const depth = Math.min(5, room - 0.6);
        if (depth >= 2.5) gablet(kit, wall, u - 3.4, u + 3.4, roof + 0.4, 8.2, depth);
      }
    });
    cornice(kit, outline, roof, TRIM, 0.45, 3.5);
    // Steep slate skirt behind the cornice: one mitred ring inside the wall line, then a flat deck (a pitched attic seen from the street).
    skirtRoof(kit, outline, roof, SKIRT_IN, SKIRT_RISE, SLATE, DECK);
  },
};
