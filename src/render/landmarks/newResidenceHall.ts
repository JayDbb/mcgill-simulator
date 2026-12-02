/**
 * McGill New Residence Hall (the upper-campus student residence tower), modelled by hand as a
 * fourteen-storey pale precast block: a regular grid of small windows over continuous darker
 * spandrel strips, a taller glazed ground floor, a flat roof with a thin coping and a two-level
 * rooftop plant box. No lettering, logo or flag is drawn.
 *
 * VERIFIED: the OSM outline of way/143174079 (31 corners; the long faces are about 25 to 40 m), the
 * pack height (45.6 m) and the tags building:levels=14, roof:levels=2, roof:shape=flat.
 * APPROXIMATE (no photograph): the cladding colour, the window size and rhythm, the plant box, and
 * the entrance (not drawn, the entrance face is not known).
 */
import type { Kit, Paint } from "./kit.ts";
import { cornice, penthouse, windowGrid } from "./campusBlock.ts";
import type { Landmark } from "./landmark.ts";
import { stone } from "./weather.ts";

export const RESIDENCE_HEIGHT = { base: 4.2, storey: 3.0, roof: 45.6 } as const;

const WALL: Paint = stone("concrete", "#d3cdc1", 0.5);
const SPANDREL: Paint = { surface: "smooth", color: "#9b9488" };
const COPING: Paint = { surface: "smooth", color: "#8e8a82" };
const PLANT: Paint = { surface: "smooth", color: "#b6b0a6" };
const DECK: Paint = { surface: "flat", color: "#74726f" };

export const newResidenceHall: Landmark = {
  name: "new-residence-hall",
  replaces: ["way/143174079"],
  build(kit: Kit) {
    kit.frame("new-residence-hall");
    const building = kit.world.buildings.find((b) => b.id === "way/143174079");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([
      outline.reduce((n, p) => n + p[0], 0) / outline.length,
      outline.reduce((n, p) => n + p[1], 0) / outline.length,
    ]);
    const { base, storey, roof } = RESIDENCE_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    windowGrid(kit, outline, {
      height: roof, base, storey, bay: 4.2, fill: 0.58, paneHeight: 1.7, sill: 0.85, frame: "#3a3f45", lit: 0.5,
      spandrel: SPANDREL, spandrelStrip: true, minWall: 4.5, groundPane: { fill: 0.8, sill: 0.4, head: base - 0.6 },
    });
    cornice(kit, outline, roof, COPING, 0.25, 4.5);
    penthouse(kit, outline, roof, 5.6, [8, 6], PLANT, PLANT);
  },
};
