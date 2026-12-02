/**
 * Administrative Pavilion (A) of the Royal Victoria Hospital, upper campus, modelled by hand as a
 * grey-stone institutional block: rough greystone walls, tall punched windows on four storeys, a
 * string course over the ground storey, a dark slate-coloured attic band standing in for the roof
 * edge, and a projecting cornice. No lettering or signage is drawn.
 *
 * VERIFIED: the OSM outline of way/178696357 (77 corners: a long bent front with small bay and
 * turret corners on the south-east side, drawn as built) and the pack height (20.7 m). The Royal
 * Victoria's original 1893 buildings are public record as grey limestone.
 * APPROXIMATE (no photograph, and that this way is the original block is a reading, not a tag):
 * the greystone colour, the storey count and rhythm, the slate attic band. The pitched roofs, the
 * turret caps and the chimneys of the real building are NOT modelled: the outline is too jagged
 * for a cheap hip roof, so the roof is a flat lid behind the attic band.
 */
import { KIND } from "../facades/geometry.ts";
import type { Kit, Paint } from "./kit.ts";
import { cornice, windowGrid } from "./campusBlock.ts";
import { eachWall } from "./stonework.ts";
import type { Landmark } from "./landmark.ts";
import { stone } from "./weather.ts";

export const ADMIN_PAVILION_HEIGHT = { base: 4.0, storey: 3.9, roof: 20.7 } as const;

const WALL: Paint = stone("greystone", "#a09c94", 0.8);
const TRIM: Paint = stone("smooth", "#c6c1b6", 0.5);
const SLATE: Paint = { surface: "smooth", color: "#4b5158", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#6d6b69" };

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
      kit.slab(wall, 0, wall.length, base - 0.15, base + 0.25, 0.2, TRIM);
      kit.panel(wall, 0.05, wall.length - 0.05, roof - 4.2, roof - 0.7, 0.1, SLATE);
    });
    cornice(kit, outline, roof, TRIM, 0.45, 3.5);
  },
};
