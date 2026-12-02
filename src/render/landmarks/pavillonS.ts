/**
 * Pavillon S (Royal Victoria Hospital, upper campus), modelled by hand as a mid-rise hospital wing:
 * buff precast-concrete walls, wide ribbon windows over continuous pale sill strips, a taller glazed ground
 * floor, a thin concrete coping and a rooftop plant box. One end (the one further from the middle of the
 * wing) has a darker brick end bay with a full-height glazed slot and a stair tower, so the wing differs
 * from its two neighbours. No lettering or signage is drawn.
 *
 * VERIFIED: the OSM outline of way/178823558 (22 corners, a long bent wing about 120 m by 20 m on
 * the upper-campus slope) and the pack height (38.1 m).
 * APPROXIMATE (no photograph, and the building's age and cladding are not recorded in the pack):
 * the buff cladding (brick was tried and read far too red), the storey count, the ribbon rhythm and the plant box.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { cornice, penthouse, windowGrid } from "./campusBlock.ts";
import { eachWall } from "./stonework.ts";
import type { Landmark } from "./landmark.ts";
import { brick, stone } from "./weather.ts";

export const PAVILLON_S_HEIGHT = { base: 4.5, storey: 4.0, roof: 38.1 } as const;

const WALL: Paint = stone("concrete", "#c9bfac", 0.5);
const SILL: Paint = { surface: "smooth", color: "#cfc7b8" };
const COPING: Paint = { surface: "smooth", color: "#a39d92" };
const PLANT: Paint = { surface: "smooth", color: "#aaa59b" };
/** The end bay: darker brick and a dark glazed slot, so the wing does not read as a twin of its neighbours. */
const BAY: Paint = brick("#8a5646", 0.6, 0.8);
const SLOT: Paint = { surface: "smooth", color: "#3f5563", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#74726f" };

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
    // The end bay: of the two ~13 m end walls, the one further from the middle of the wing.
    const walls: (Wall & { length: number })[] = [];
    eachWall(outline, (wall) => walls.push(wall));
    const mid: P2 = [outline.reduce((n, p) => n + p[0], 0) / outline.length, outline.reduce((n, p) => n + p[1], 0) / outline.length];
    const far = (wall: Wall & { length: number }): number => {
      const [s, d] = onWall(wall, wall.length / 2);
      return Math.hypot(s - mid[0], d - mid[1]);
    };
    const end = walls.filter((w) => w.length >= 10 && w.length <= 16).sort((a, b) => far(b) - far(a))[0];
    const isEnd = (wall: Wall): boolean => Boolean(end) && wall.origin[0] === end!.origin[0] && wall.origin[1] === end!.origin[1];
    windowGrid(kit, outline, {
      height: roof, base, storey, bay: 6.4, fill: 0.78, paneHeight: 1.6, sill: 1.0, frame: "#3c4146", lit: 0.45,
      spandrel: SILL, spandrelStrip: true, minWall: 5, groundPane: { fill: 0.85, sill: 0.5, head: base - 0.7 },
      skip: (wall, u) => isEnd(wall) && Math.abs(u - end!.length / 2) < 5,
    });
    cornice(kit, outline, roof, COPING, 0.3, 5);
    if (end) {
      // A brick stair tower standing on the end wall, clear of the penthouse, with a full-height glazed slot.
      const w = end.length;
      const poly = ccw([onWall(end, 1.5, 0), onWall(end, w - 1.5, 0), onWall(end, w - 1.5, -5.5), onWall(end, 1.5, -5.5)]);
      kit.prism(poly, roof, roof + 4.6, BAY, COPING, null);
      kit.panel(end, 1.5, w - 1.5, base - 0.4, roof, 0.1, BAY);
      kit.panel(end, w / 2 - 1.1, w / 2 + 1.1, base - 0.2, roof + 4.0, 0.16, SLOT);
    }
    penthouse(kit, outline, roof, 4, [7, 5], PLANT, PLANT);
  },
};
