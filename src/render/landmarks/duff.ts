/**
 * Duff Medical Building (FEAT-215.6), modelled by hand: cool grey limestone mass with tall
 * windows, a crow-stepped south gable, a corner turret under a green copper cone, and a
 * steep copper roof.
 *
 * Plan: the OSM outline of way/23815120. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the University/Pine face; other sides
 * and heights are guesses. Banners and logos are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, ngon, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, spire } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";

export const DUFF_HEIGHT = { eave: 14.5, ridge: 28, turret: 32 } as const;

/** Cool greystone ashlar — smooth+tint still read as warm brick under the pixel look. */
const WALL: Paint = { surface: "greystone", color: "#c5ccd4", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#dce2e8", kind: KIND.bare };
const COPPER: Paint = { surface: "copper", color: "#3f8a64", kind: KIND.bare };
const COPPER_DARK: Paint = { surface: "copper", color: "#2f6a4c", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#9a9ea2" };
const FRAME = "#4a5048";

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
    kit.mass(outline, eave, WALL, DECK);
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
    const [minX, maxX, minZ, maxZ] = outline.reduce(
      ([a, b, c, d], [x, z]) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)] as const,
      [Infinity, -Infinity, Infinity, -Infinity] as const,
    );
    // Bright copper hip — large rise so it fills the skyline above the limestone.
    kit.hipRoof(minX + 1, maxX - 1, minZ + 1, maxZ - 1, eave, ridge - eave, COPPER);
    const tx = maxX - 0.5;
    const tz = maxZ - 0.5;
    const drum = ngon(tx, tz, 2.8, 16);
    kit.prism(drum, "ground", turret - 5, WALL, TRIM);
    kit.solid(drum, "ground", turret - 5);
    eachWall(ccw(drum), (wall) => {
      if (wall.length < 1.2) return;
      opening(kit, wall, wall.length / 2, 5.5, 8.8, 0.95, { lit: 0.45, frame: FRAME });
      opening(kit, wall, wall.length / 2, 10.5, 13.8, 0.95, { lit: 0.4, frame: FRAME });
    });
    spire(kit, ngon(tx, tz, 3.0, 16), turret - 5, turret, COPPER_DARK);
    // Crow-stepped gable: deep stepped limestone masses on the south edge.
    let best = { len: 0, a: outline[0]!, b: outline[1]! };
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i]!;
      const b = outline[(i + 1) % outline.length]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len > best.len && (a[1] + b[1]) / 2 > (minZ + maxZ) / 2) best = { len, a, b };
    }
    const face = edgeWall(best.a, best.b);
    for (let step = 0; step < 8; step++) {
      const inset = 0.8 + step * 1.65;
      if (inset * 2 >= face.length - 0.5) break;
      const y0 = eave + step * 1.55;
      kit.slab(face, inset, face.length - inset, y0, y0 + 1.5, 1.4, WALL);
    }
  },
};
