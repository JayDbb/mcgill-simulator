/**
 * Duff Medical Building (FEAT-215.6), modelled by hand: grey limestone mass with tall
 * windows, crow-stepped gables, a corner turret under a green copper cone, and a steep
 * copper roof.
 *
 * Plan: the OSM outline of way/23815120. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the University/Pine face; other sides
 * and heights are guesses. Banners and logos are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, ngon, type Kit, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, spire } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";
import { PALETTE } from "../tokens.ts";

export const DUFF_HEIGHT = { eave: 16, ridge: 24, turret: 28 } as const;

const WALL: Paint = stone("greystone", "#c5c0b4");
const TRIM: Paint = stone("smooth", "#b4aea2");
const COPPER: Paint = { surface: "copper", color: PALETTE.verdigris, kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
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
        for (const [y0, y1] of [[1.2, 4.2], [5.4, 8.8], [10.2, 13.6]] as const) {
          opening(kit, wall, u, y0, y1, 1.35, { lit: 0.4, frame: FRAME, surround: "#c9c4b4", hood: "flat" });
        }
      }
    });
    outlineQuoins(kit, outline, 1, eave - 1.2, TRIM, 5);
    const [minX, maxX, minZ, maxZ] = outline.reduce(
      ([a, b, c, d], [x, z]) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)] as const,
      [Infinity, -Infinity, Infinity, -Infinity] as const,
    );
    kit.hipRoof(minX + 2, maxX - 2, minZ + 2, maxZ - 2, eave, ridge - eave, COPPER);
    const tx = maxX - 1.2, tz = maxZ - 1.2;
    const drum = ngon(tx, tz, 2.2, 16);
    kit.prism(drum, "ground", turret - 4, WALL, TRIM);
    kit.solid(drum, "ground", turret - 4);
    eachWall(ccw(drum), (wall) => {
      if (wall.length < 1.2) return;
      opening(kit, wall, wall.length / 2, 6, 9, 0.9, { lit: 0.45, frame: FRAME });
      opening(kit, wall, wall.length / 2, 11, 14, 0.9, { lit: 0.4, frame: FRAME });
    });
    spire(kit, ngon(tx, tz, 2.4, 16), turret - 4, turret, COPPER);
    // Crow-steps on the longest near-south edge.
    let best = { len: 0, a: outline[0]!, b: outline[1]! };
    for (let i = 0; i < outline.length; i++) {
      const a = outline[i]!, b = outline[(i + 1) % outline.length]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len > best.len && (a[1] + b[1]) / 2 > (minZ + maxZ) / 2) best = { len, a, b };
    }
    const face = edgeWall(best.a, best.b);
    for (let step = 0; step < 5; step++) {
      const inset = 2 + step * 1.4;
      if (inset * 2 >= face.length - 1) break;
      kit.slab(face, inset, face.length - inset, eave + step * 1.1, eave + step * 1.1 + 1.05, 0.35, WALL);
    }
  },
};
