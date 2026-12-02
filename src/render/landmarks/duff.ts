/**
 * Duff Medical Building (FEAT-215.6), modelled by hand: cool grey limestone mass with tall
 * windows, a corner turret under a green copper cone, and a steep copper roof that follows
 * the footprint (the crow-stepped gable was dropped: it floated past the walls).
 *
 * Plan: the OSM outline of way/23815120. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the University/Pine face; other sides
 * and heights are guesses. Banners and logos are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, ngon, type Kit, type P2, type Paint } from "./kit.ts";
import { insetRing, simplifyRing } from "./campusShared.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, spire } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";

export const DUFF_HEIGHT = { eave: 14.5, ridge: 28, turret: 32 } as const;

/** Cool greystone ashlar — smooth+tint still read as warm brick under the pixel look. */
const WALL: Paint = { surface: "greystone", color: "#c5ccd4", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#dce2e8", kind: KIND.bare };
const COPPER: Paint = { surface: "copper", color: "#3f8a64", kind: KIND.bare };
const COPPER_DARK: Paint = { surface: "copper", color: "#2f6a4c", kind: KIND.bare };
const FRAME = "#4a5048";

/**
 * A steep copper roof that follows the real (rotated, many-cornered) outline instead of its
 * bounding box: each tier steps in from the eave ring, so the roof never passes the wall line.
 */
function copperRoof(kit: Kit, outline: readonly P2[], eave: number, rise: number): void {
  const tiers = [[3.0, 0.55], [3.0, 0.45]] as const;
  let ring = ccw(simplifyRing(outline, 3.5));
  let y = eave;
  for (const [inset, share] of tiers) {
    const next = insetRing(ring, inset);
    const top = y + rise * share;
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length;
      const out = edgeWall(a, ring[j]!).out;
      kit.quad([[a[0], y, a[1]], [ring[j]![0], y, ring[j]![1]], [next[j]![0], top, next[j]![1]], [next[i]![0], top, next[i]![1]]],
        [out[0], 0.8, out[1]], COPPER);
    });
    ring = next;
    y = top;
  }
  kit.cap(ring, y, COPPER_DARK);
}

export const duff: Landmark = {
  name: "duff-medical",
  replaces: ["way/23815120"],
  build(kit) {
    kit.frame("duff-medical");
    const building = kit.world.buildings.find((b) => b.id === "way/23815120");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-388, -558]);
    const { eave, ridge, turret } = DUFF_HEIGHT;
    // The copper roof covers the whole plan, so the walls carry no flat lid of their own.
    kit.prism(outline, "ground", eave, WALL, null);
    kit.solid(outline, "ground", eave);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      kit.slab(wall, 0, wall.length, eave - 0.3, eave + 0.15, 0.28, TRIM);
      if (wall.length > 4) dentils(kit, wall, 0.3, wall.length - 0.3, eave - 0.75, TRIM, 0.5, 0.32, 0.28);
      const count = Math.max(1, Math.floor(wall.length / 3.2));
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        for (const [y0, y1] of [[1.2, 4.2], [5.4, 8.8], [10.0, 13.0]] as const) {
          opening(kit, wall, u, y0, y1, 1.35, { lit: 0.4, frame: FRAME, surround: "#e0e4e8", hood: "flat" });
        }
      }
    });
    outlineQuoins(kit, outline, 1, eave - 1.2, TRIM, 5);
    copperRoof(kit, outline, eave, ridge - eave);
    // Corner turret: the outline corner nearest the north-east of the plan, moved inside the walls
    // (the old turret sat on the bounding-box corner, outside the real footprint).
    const ring = ccw(outline);
    const inner = insetRing(ring, 3.0);
    const cornerAt = ring.reduce((best, p, i) => (p[0] + p[1] > ring[best]![0] + ring[best]![1] ? i : best), 0);
    const [tx, tz] = inner[cornerAt]!;
    const drum = ngon(tx, tz, 2.6, 16);
    kit.prism(drum, "ground", turret - 5, WALL, TRIM);
    kit.solid(drum, "ground", turret - 5);
    eachWall(ccw(drum), (wall) => {
      if (wall.length < 1.2) return;
      opening(kit, wall, wall.length / 2, 5.5, 8.8, 0.95, { lit: 0.45, frame: FRAME });
      opening(kit, wall, wall.length / 2, 10.5, 13.8, 0.95, { lit: 0.4, frame: FRAME });
    });
    spire(kit, ngon(tx, tz, 2.8, 16), turret - 5, turret, COPPER_DARK);
  },
};
