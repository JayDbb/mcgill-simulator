/**
 * Pavillon S (Royal Victoria Hospital, upper campus), modelled by hand as a mid-rise hospital wing:
 * buff precast-concrete walls, wide ribbon windows over continuous pale sill strips, a taller glazed ground
 * floor, a thin concrete coping and a rooftop plant box. No lettering or signage is drawn.
 *
 * VERIFIED: the OSM outline of way/178823558 (22 corners, a long bent wing about 120 m by 20 m on
 * the upper-campus slope) and the pack height (38.1 m).
 * APPROXIMATE (no photograph, and the building's age and cladding are not recorded in the pack):
 * the buff cladding (brick was tried and read far too red), the storey count, the ribbon rhythm and the plant box.
 */
import type { Kit, Paint } from "./kit.ts";
import { cornice, penthouse, windowGrid } from "./campusBlock.ts";
import type { Landmark } from "./landmark.ts";
import { stone } from "./weather.ts";

export const PAVILLON_S_HEIGHT = { base: 4.5, storey: 4.0, roof: 38.1 } as const;

const WALL: Paint = stone("concrete", "#c9bfac", 0.5);
const SILL: Paint = { surface: "smooth", color: "#cfc7b8" };
const COPING: Paint = { surface: "smooth", color: "#a39d92" };
const PLANT: Paint = { surface: "smooth", color: "#aaa59b" };
const DECK: Paint = { surface: "flat", color: "#8d8a85" };

export const pavillonS: Landmark = {
  name: "pavillon-s",
  replaces: ["way/178823558"],
  build(kit: Kit) {
    kit.frame("pavillon-s");
    const building = kit.world.buildings.find((b) => b.id === "way/178823558");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([
      outline.reduce((n, p) => n + p[0], 0) / outline.length,
      outline.reduce((n, p) => n + p[1], 0) / outline.length,
    ]);
    const { base, storey, roof } = PAVILLON_S_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    windowGrid(kit, outline, {
      height: roof, base, storey, bay: 6.0, fill: 0.78, paneHeight: 1.6, sill: 1.0, frame: "#3c4146", lit: 0.45,
      spandrel: SILL, spandrelStrip: true, minWall: 5, groundPane: { fill: 0.85, sill: 0.5, head: base - 0.7 },
    });
    cornice(kit, outline, roof, COPING, 0.3, 5);
    penthouse(kit, outline, roof, 4, [7, 5], PLANT, PLANT);
  },
};
