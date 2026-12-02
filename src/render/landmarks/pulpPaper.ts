/**
 * Pulp & Paper Research Centre (3420 University Street), modelled by hand: a dark greystone
 * corner block with tall arched ground openings, a regular rectangular upper window grid, and a
 * flat roof. Lettering and AC units are left out.
 *
 * Plan: the OSM outline of way/20168780. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the University corner; other sides and
 * heights are guesses.
 */
import { edgeWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, groundAt, opening, roundArch } from "./stonework.ts";

export const PULP_PAPER_HEIGHT = { lobby: 5.2, storey: 3.6, storeys: 2, roof: 13.6 } as const;

/** Long University Street span (Commons façade). */
const FRONT = edgeWall([48.38, -196.24], [85.28, -171.20]);

const WALL: Paint = stone("greystone", "#7a828c");
/** Same grey as the wall, one step lighter: arches and belts read as carved stone, not white. */
const TRIM: Paint = stone("smooth", "#8f97a1");
const DECK: Paint = { surface: "flat", color: "#6a7078" };
const FRAME = "#2a2e34";

type LongWall = Wall & { length: number };

function isStreet(wall: LongWall): boolean {
  return wall.length > 34;
}

/**
 * Stone round-headed ground opening with a dark recess. The pale backing panel and the extra
 * white discs were dropped: together with the belt they read as a white band of garage doors.
 */
function fatArch(kit: Kit, wall: Wall, u: number, y0: number, spring: number, width: number, lit: number): void {
  roundArch(kit, wall, u, y0, spring, width, TRIM, {
    lit, frame: FRAME, opening: lit > 0.7 ? "portal" : undefined,
  });
}

export const pulpPaper: Landmark = {
  name: "pulp-paper",
  replaces: ["way/20168780"],
  build(kit) {
    kit.frame("pulp-paper");
    const building = kit.world.buildings.find((b) => b.id === "way/20168780");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, roof } = PULP_PAPER_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const street = isStreet(wall);
      // Fewer, wider bays so each arch head fills more of the façade.
      const bays = street ? Math.max(5, Math.floor(wall.length / 5.8)) : Math.max(2, Math.floor(wall.length / 5.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const door = street && i === Math.floor(bays / 2);
        const width = Math.min(door ? 2.8 : 2.2, bayW - 0.55);
        // The street runs downhill along the front: seat each arch on the ground at its own bay (an
        // arch whose sill sinks below the terrain is dropped by `opening`, which left only pale
        // surrounds, the "garage doors" of review 3). The crown stays at one height.
        const spring = door ? lobby - 0.55 : lobby - 0.7;
        const sill = Math.max(door ? 0.2 : 0.45, groundAt(kit, wall, u) + 0.3);
        if (spring - sill > 1.3) fatArch(kit, wall, u, sill, spring, width, door ? 0.9 : 0.45);
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.45;
          const y1 = lobby + (k + 1) * storey - 0.5;
          opening(kit, wall, u, y0, y1, Math.min(1.45, bayW - 1.1), {
            lit: 0.35, frame: FRAME, surround: "#8a929c", hood: "flat",
          });
        }
      }
      // Belt sits clearly above the arch crowns.
      kit.slab(wall, 0, wall.length, lobby + 0.05, lobby + 0.35, 0.28, TRIM);
      kit.slab(wall, 0, wall.length, roof - 0.45, roof + 0.2, 0.35, TRIM);
    });
    const mid = FRONT.length / 2;
    kit.slab(FRONT, 0.4, FRONT.length - 0.4, roof - 0.7, roof - 0.45, 0.4, TRIM);
    kit.slab(FRONT, mid - 2.0, mid + 2.0, 0.05, 0.4, 2.6, TRIM);
  },
};
