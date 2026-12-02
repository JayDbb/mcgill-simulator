/**
 * Les Cours Mont-Royal (the former Mount Royal Hotel, 1922; a shopping arcade and offices since the
 * 1980s), modelled by hand as a tall buff-stone block: a two-storey stone base of shopfront glazing,
 * a regular grid of narrow punched windows over pale sill strips, string courses at the base and
 * under the cornice, a heavy projecting cornice and a rooftop plant box.
 *
 * VERIFIED: the OSM outline of way/19898459 (17 corners, one ring) and the pack height (46.1 m);
 * name, retail/mall use and the hotel origin are public record.
 * APPROXIMATE (no photograph): the buff colour, the storey count, the window rhythm and the lack of
 * any setback or roof detail. No lettering, signage or canopy is drawn.
 */
import type { Kit, Paint } from "./kit.ts";
import { cornice, penthouse, windowGrid } from "./campusBlock.ts";
import { eachWall } from "./stonework.ts";
import type { Landmark } from "./landmark.ts";
import { stone } from "./weather.ts";

export const COURS_HEIGHT = { base: 7.2, storey: 3.9, roof: 46.1 } as const;

const WALL: Paint = stone("concrete", "#cdbd9d", 0.6);
const BASE: Paint = stone("rusticated", "#a79c86", 0.6);
const TRIM: Paint = stone("smooth", "#dcd2bb", 0.5);
const SILL: Paint = { surface: "smooth", color: "#bfb299" };
const PLANT: Paint = { surface: "smooth", color: "#a09a90" };
const DECK: Paint = { surface: "flat", color: "#767474" };

export const coursMontRoyal: Landmark = {
  name: "cours-mont-royal",
  replaces: ["way/19898459"],
  build(kit: Kit) {
    kit.frame("cours-mont-royal");
    const building = kit.world.buildings.find((b) => b.id === "way/19898459");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([
      outline.reduce((n, p) => n + p[0], 0) / outline.length,
      outline.reduce((n, p) => n + p[1], 0) / outline.length,
    ]);
    const { base, storey, roof } = COURS_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    windowGrid(kit, outline, {
      height: roof, base, storey, bay: 7.0, fill: 0.55, paneHeight: 1.9, sill: 0.9, frame: "#3d3a36", lit: 0.35,
      spandrel: SILL, spandrelStrip: true, minWall: 5, groundPane: { fill: 0.78, sill: 0.6, head: base - 1.4 },
    });
    eachWall(outline, (wall) => {
      if (wall.length < 5) return;
      // The stone base and the string course that caps it, then the course under the cornice.
      kit.panel(wall, 0.05, wall.length - 0.05, 0, base - 0.1, 0.07, BASE);
      kit.slab(wall, 0, wall.length, base - 0.1, base + 0.35, 0.3, TRIM);
      kit.slab(wall, 0, wall.length, roof - 3.0, roof - 2.6, 0.22, TRIM);
    });
    cornice(kit, outline, roof, TRIM, 0.7, 5);
    penthouse(kit, outline, roof, 4.5, [10, 7], PLANT, { surface: "flat", color: "#b2aca2" });
  },
};
