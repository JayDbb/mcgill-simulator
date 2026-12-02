/**
 * Genome Building (McGill Genome Centre, 740 Dr Penfield; OSM "Penfield 740"), modelled by hand as a
 * glass-clad research block: a blue-green curtain wall of flat pane quads over dark spandrels, a
 * glazed ground floor, a thin dark parapet and a rooftop plant box.
 *
 * VERIFIED: the OSM outline of way/21341171, the pack height (25.1 m) and the tag material=glass.
 * APPROXIMATE (no photograph): storey count and bay rhythm, the exact glass tint, the plant box.
 * No entrance canopy is modelled because the entrance face is not known.
 */
import { KIND } from "../facades/geometry.ts";
import type { Kit, Paint } from "./kit.ts";
import { cornice, penthouse, windowGrid } from "./campusBlock.ts";
import type { Landmark } from "./landmark.ts";

export const GENOME_HEIGHT = { base: 4.8, storey: 3.9, roof: 25.1 } as const;

const GLASS: Paint = { surface: "smooth", color: "#6f93a6", kind: KIND.bare };
const SPANDREL: Paint = { surface: "smooth", color: "#4b5a62", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#59656c", kind: KIND.bare };
const PLANT: Paint = { surface: "smooth", color: "#9aa2a6", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#7d8184" };

export const genome: Landmark = {
  name: "genome",
  replaces: ["way/21341171"],
  build(kit: Kit) {
    kit.frame("genome");
    const building = kit.world.buildings.find((b) => b.id === "way/21341171");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([
      outline.reduce((n, p) => n + p[0], 0) / outline.length,
      outline.reduce((n, p) => n + p[1], 0) / outline.length,
    ]);
    const { base, storey, roof } = GENOME_HEIGHT;
    kit.mass(outline, roof, GLASS, DECK);
    windowGrid(kit, outline, {
      height: roof, base, storey, bay: 3.2, fill: 0.92, paneHeight: 2.2, sill: 0.95, frame: "#2f3a40", lit: 0.4,
      spandrel: SPANDREL, minWall: 4, groundPane: { fill: 0.9, sill: 0.5, head: base - 0.6 },
    });
    cornice(kit, outline, roof, TRIM, 0.3, 4);
    penthouse(kit, outline, roof, 3.2, [9, 5], PLANT, { surface: "flat", color: "#b2aca2" });
  },
};
