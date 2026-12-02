/**
 * Genome Building (McGill Genome Centre, 740 Dr Penfield; OSM "Penfield 740"), modelled by hand as a
 * glass-clad research block: a blue-green curtain wall of flat pane quads over dark spandrels, a
 * glazed ground floor, a thin dark parapet and a rooftop plant box.
 *
 * VERIFIED: the OSM outline of way/21341171, the pack height (25.1 m) and the tag material=glass.
 * APPROXIMATE (no photograph): storey count and bay rhythm, the exact glass tint, the plant box, the
 * pale mullion fins at every second bay. The entrance face is not known: the glazed entrance bay and
 * its canopy are placed on the longest face, a guess.
 */
import { KIND } from "../facades/geometry.ts";
import type { Kit, Paint, Wall } from "./kit.ts";
import { penthouse, windowGrid } from "./campusBlock.ts";
import { eachWall, opening } from "./stonework.ts";
import type { Landmark } from "./landmark.ts";

export const GENOME_HEIGHT = { base: 4.8, storey: 3.9, roof: 25.1 } as const;

const GLASS: Paint = { surface: "smooth", color: "#6f93a6", kind: KIND.bare };
const SPANDREL: Paint = { surface: "smooth", color: "#4b5a62", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#59656c", kind: KIND.bare };
const FIN: Paint = { surface: "smooth", color: "#c9d1d4", kind: KIND.bare };
const ENTRY_GLASS: Paint = { surface: "smooth", color: "#3d6f88", kind: KIND.bare };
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
    // The entrance is not known: it goes on the longest face (approximate), a glazed bay under a canopy.
    let front: (Wall & { length: number }) | null = null;
    eachWall(outline, (wall) => {
      if (!front || wall.length > front.length) front = wall;
    });
    const door = front as (Wall & { length: number }) | null;
    const atDoor = (wall: Wall, u: number): boolean =>
      Boolean(door) && wall.origin[0] === door!.origin[0] && wall.origin[1] === door!.origin[1] && Math.abs(u - door!.length / 2) < 3.3;
    windowGrid(kit, outline, {
      height: roof, base, storey, bay: 3.2, fill: 0.92, paneHeight: 2.2, sill: 0.95, frame: "#2f3a40", lit: 0.4,
      spandrel: SPANDREL, minWall: 4, groundPane: { fill: 0.9, sill: 0.5, head: base - 0.6 },
      skip: (wall, u, k) => k === 0 && atDoor(wall, u),
    });
    // Mullion rhythm: a pale full-height fin at every second bay line, so the curtain wall reads as paired panes.
    eachWall(outline, (wall) => {
      if (wall.length < 4) return;
      const n = Math.max(1, Math.round(wall.length / 3.2));
      for (let i = 0; i <= n; i += 2) {
        const u = Math.min(wall.length - 0.15, Math.max(0.15, (i * wall.length) / n));
        kit.panel(wall, u - 0.17, u + 0.17, base - 0.6, roof - 0.5, 0.1, FIN);
      }
    });
    if (door) {
      const mid = door.length / 2;
      opening(kit, door, mid, 0.2, base - 0.9, 5.0, { lit: 0.95, frame: "#2f3a40", opening: "portal" });
      kit.slab(door, mid - 3.4, mid + 3.4, base - 0.55, base - 0.15, 2.6, FIN);
      kit.panel(door, mid - 3.3, mid + 3.3, base - 0.15, roof - 1.2, 0.08, ENTRY_GLASS);
    }
    // A thin dark parapet band as one flat quad per wall (a 30 cm slab was 8 triangles a wall for the same read).
    eachWall(outline, (wall) => {
      if (wall.length < 4) return;
      kit.panel(wall, 0, wall.length, roof - 0.7, roof + 0.3, 0.12, TRIM);
    });
    penthouse(kit, outline, roof, 3.2, [9, 5], PLANT, { surface: "flat", color: "#b2aca2" });
  },
};
