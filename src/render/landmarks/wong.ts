/**
 * M. H. Wong Building (FEAT-215.6), modelled by hand: light grey panelled L-shaped mass with
 * horizontal window bands, a recessed glass lobby under a flat canopy, and a darker
 * cantilevered upper wing.
 *
 * Plan: the OSM outline of way/21340760. One openly licensed photograph shows the plaza
 * corner (docs/provenance/landmark-references.json); other sides and heights are guesses.
 * Lettering, Chinese characters, wayfinding signs and the plaza sculpture are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, onWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const WONG_HEIGHT = { lobby: 4.2, storey: 3.6, storeys: 5, roof: 22.5 } as const;

const PANEL: Paint = stone("concrete", "#c8c4bc");
const DARK: Paint = stone("smooth", "#8a8680");
const FRAME = "#9aa2aa";
const GLASS = "#6a7888";
const SHADE: Paint = { surface: "smooth", color: "#5a5854", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#9a968e" };
const CANOPY_PAINT: Paint = { surface: "smooth", color: "#b0b4b8", kind: KIND.bare };

function bands(kit: Kit, wall: Wall, length: number, fromStorey: number, toStorey: number): void {
  const { lobby, storey } = WONG_HEIGHT;
  const count = Math.max(1, Math.floor(length / 3.8));
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * length) / count;
    for (let k = fromStorey; k < toStorey; k++) {
      const y0 = lobby + k * storey + 0.45;
      const y1 = lobby + (k + 1) * storey - 0.55;
      opening(kit, wall, u, y0, y1, 2.8, { lit: 0.35, frame: FRAME, surround: null });
      kit.slab(wall, u - 1.5, u + 1.5, y0 - 0.15, y0, 0.12, DARK);
    }
  }
}

export const wong: Landmark = {
  name: "wong",
  replaces: ["way/21340760"],
  build(kit) {
    kit.frame("wong");
    const building = kit.world.buildings.find((b) => b.id === "way/21340760");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const, [0, 0] as const);
    kit.datum = kit.ground(centre);
    const { lobby, storeys, roof } = WONG_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      // Ground glass lobby strip.
      const count = Math.max(1, Math.floor(wall.length / 4));
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        opening(kit, wall, u, 0.4, lobby - 0.4, 3.2, { lit: 0.7, frame: GLASS, opening: "portal" });
      }
      kit.slab(wall, 0, wall.length, lobby - 0.15, lobby + 0.2, 0.2, DARK);
      bands(kit, wall, wall.length, 0, storeys);
      kit.slab(wall, 0, wall.length, roof - 0.4, roof + 0.1, 0.25, DARK);
    });
    // Darker cantilever suggestion on the north-west corner of the outline.
    const [minX, maxX, minZ, maxZ] = outline.reduce(
      ([a, b, c, d], [x, z]) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)] as const,
      [Infinity, -Infinity, Infinity, -Infinity] as const,
    );
    const wing = ccw([
      [minX - 1.5, minZ - 0.5],
      [minX + (maxX - minX) * 0.45, minZ - 0.5],
      [minX + (maxX - minX) * 0.45, minZ + (maxZ - minZ) * 0.4],
      [minX - 1.5, minZ + (maxZ - minZ) * 0.4],
    ]);
    kit.prism(wing, roof - 5.5, roof + 0.2, DARK, DECK, SHADE);
    kit.solid(wing, roof - 5.5, roof + 0.2);
    // Flat entrance canopy near the re-entrant corner (approximate plaza face).
    const midX = (minX + maxX) / 2;
    const midZ = (minZ + maxZ) / 2;
    kit.box(midX - 4, midX + 4, midZ - 1, midZ + 5, lobby - 0.2, lobby + 0.35, CANOPY_PAINT, CANOPY_PAINT);
  },
};
