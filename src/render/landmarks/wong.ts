/**
 * M. H. Wong Building (FEAT-215.6), modelled by hand: light grey panelled L-shaped mass with
 * horizontal window bands, a recessed glass lobby under a flat canopy at the plaza re-entrant
 * corner, and a darker cantilevered upper wing.
 *
 * Plan: OSM way/21340760 is a fat parallelogram with only a shallow jog, so the hand mesh uses
 * a deepened L cut on the Rutherford side (still inside the footprint) so a visitor can read
 * two wings meeting under one canopy. Openly licensed photograph in
 * docs/provenance/landmark-references.json. Lettering and plaza sculpture are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, type Kit, type Paint, type P2, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const WONG_HEIGHT = { lobby: 4.4, storey: 3.6, storeys: 5, roof: 22.5 } as const;

const PANEL: Paint = stone("concrete", "#c8c4bc");
const DARK: Paint = stone("smooth", "#8a8680");
const FRAME = "#344050";
const GLASS = "#6a7888";
const DECK: Paint = { surface: "flat", color: "#9a968e" };
const CANOPY_PAINT: Paint = { surface: "smooth", color: "#b3ab9b", kind: KIND.bare };
/** The upper cantilevered wing: dark charcoal precast (the Commons photograph shows it clearly darker than the pale wings) over a mid-tone soffit. */
const WING: Paint = stone("smooth", "#5d5a56");
const WING_SOFFIT: Paint = { surface: "smooth", color: "#74706a", kind: KIND.bare };

/** Deep L inside the OSM footprint — shallow OSM jog never read as two wings in review shots. */
const L_PLAN: readonly P2[] = [
  [-289.1, -322.3],
  [-286.8, -326.1],
  [-290.0, -328.3],
  [-272.9, -353.2],
  [-255.0, -345.0],
  [-238.0, -342.0],
  [-232.0, -328.0],
  [-222.8, -321.7],
  [-229.9, -311.5],
  [-227.3, -309.8],
  [-216.6, -302.7],
  [-229.4, -284.0],
  [-230.3, -282.7],
  [-237.1, -287.0],
  [-260.5, -303.0],
];

/**
 * Continuous ribbon glazing: each storey is one long band of glass broken by thin piers (windows up to 11 m wide, not a
 * grid of 2.8 m panes), over a dark sill line along the whole wall, so the walls read as horizontal stripes of
 * glass and pale precast like the Commons photograph, and the building costs far fewer quads than the old punched grid.
 */
function bands(kit: Kit, wall: Wall & { length: number }, fromStorey: number, toStorey: number, base: number = WONG_HEIGHT.lobby, storey: number = WONG_HEIGHT.storey): void {
  const run = wall.length - 1.2;
  if (run < 2) return;
  const count = Math.max(1, Math.ceil(run / 11));
  const pane = run / count;
  for (let k = fromStorey; k < toStorey; k++) {
    const y0 = base + k * storey + 0.55;
    const y1 = base + (k + 1) * storey - 0.3;
    for (let i = 0; i < count; i++) opening(kit, wall, 0.6 + (i + 0.5) * pane, y0, y1, pane - 0.35, { lit: 0.35, frame: FRAME, surround: null });
    kit.slab(wall, 0.6, wall.length - 0.6, y0 - 0.25, y0, 0.1, DARK);
  }
}

export const wong: Landmark = {
  name: "wong",
  replaces: ["way/21340760"],
  build(kit) {
    kit.frame("wong");
    if (!kit.world.buildings.some((b) => b.id === "way/21340760")) return;
    const outline = ccw(L_PLAN);
    const centre = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const, [0, 0] as const);
    kit.datum = kit.ground(centre);
    const { lobby, storeys, roof } = WONG_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const count = Math.max(1, Math.floor(wall.length / 4));
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        opening(kit, wall, u, 0.4, lobby - 0.4, 3.2, { lit: 0.7, frame: GLASS, opening: "portal" });
      }
      kit.slab(wall, 0, wall.length, lobby - 0.15, lobby + 0.2, 0.2, DARK);
      bands(kit, wall, 0, storeys);
      kit.slab(wall, 0, wall.length, roof - 0.4, roof + 0.1, 0.25, DARK);
    });
    const [minX, maxX, minZ, maxZ] = outline.reduce(
      ([a, b, c, d], [x, z]) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)] as const,
      [Infinity, -Infinity, Infinity, -Infinity] as const,
    );
    // Darker cantilever on the north-west upper wing — helps the L read in silhouette.
    const wing = ccw([
      [minX - 2, minZ - 1],
      [minX + (maxX - minX) * 0.5, minZ - 1],
      [minX + (maxX - minX) * 0.5, minZ + (maxZ - minZ) * 0.45],
      [minX - 2, minZ + (maxZ - minZ) * 0.45],
    ]);
    kit.prism(wing, roof - 6, roof + 0.3, WING, DECK, WING_SOFFIT);
    kit.solid(wing, roof - 6, roof + 0.3);
    // Two ribbon storeys on the dark wing, in pale glass over a thin pale parapet line, so it reads as an upper volume.
    eachWall(wing, (wall) => {
      if (wall.length < 3) return;
      bands(kit, wall, 0, 2, roof - 6, 3);
      kit.slab(wall, 0, wall.length, roof - 6.15, roof - 5.85, 0.14, CANOPY_PAINT);
    });
    // Flat canopy seated in the L notch (axis box clipped to the cut), posts on the plaza floor.
    // The forecourt in the notch is paved (ground layer), not lawn.
    kit.paved(ccw([[-258, -354], [-224, -354], [-224, -320], [-258, -320]]));
    kit.box(-252, -230, -348, -326, lobby - 0.1, lobby + 0.55, CANOPY_PAINT, CANOPY_PAINT);
    for (const [sx, sz] of [
      [-248, -344],
      [-234, -344],
      [-248, -330],
      [-234, -330],
    ] as const) {
      kit.box(sx - 0.2, sx + 0.2, sz - 0.2, sz + 0.2, 0.1, lobby - 0.1, DARK, DARK);
    }
    kit.box(-246, -236, -340, -332, 0.15, lobby - 0.15, { surface: "smooth", color: GLASS, kind: KIND.bare }, DECK);
    // A deep dark fascia round the canopy edge (it reads as a thick slab from the plaza) and mullions on the lobby glass.
    kit.box(-252.2, -229.8, -348.2, -347.8, lobby - 0.9, lobby + 0.7, DARK, DARK);
    kit.box(-252.2, -251.8, -348, -326, lobby - 0.9, lobby + 0.7, DARK, DARK);
    kit.box(-230.2, -229.8, -348, -326, lobby - 0.9, lobby + 0.7, DARK, DARK);
    for (let x = -245; x <= -237; x += 2) kit.box(x - 0.08, x + 0.08, -340.2, -339.9, 0.15, lobby - 0.15, DARK, DARK);
  },
};
