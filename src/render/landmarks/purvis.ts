/**
 * Purvis Hall (FEAT-215.6), modelled by hand: a pale limestone Beaux-Arts mansion with five
 * window bays, arched ground openings, a central arched entry under a small balcony, a cornice
 * and a flat roof with a low balustrade. Lettering and the McGill sign are left out.
 *
 * Plan: the OSM outline of way/340262486. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the street front; other sides and heights
 * are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const PURVIS_HEIGHT = { lobby: 4.2, piano: 8.2, upper: 11.6, attic: 13.8, roof: 14.6 } as const;

/** Street front (Commons façade). */
const FRONT = edgeWall([-446.91, -98.57], [-458.96, -81.16]);

const WALL: Paint = stone("greystone", "#f0e8d6", 1.1, 2.5);
const TRIM: Paint = stone("smooth", "#f6efe0", 1, 1.6);
const TRIM_C = "#f0e8d8";
const COPPER: Paint = { surface: "smooth", color: "#6a8a72", kind: KIND.bare };
const IRON: Paint = { surface: "smooth", color: "#1e2024", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#9a968e" };
const FRAME = "#4a4844";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 18 && wall.length < 24;
}

export const purvis: Landmark = {
  name: "purvis",
  replaces: ["way/340262486"],
  build(kit) {
    kit.frame("purvis");
    const building = kit.world.buildings.find((b) => b.id === "way/340262486");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, piano, upper, attic, roof } = PURVIS_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const front = isFront(wall);
      const bays = front ? 5 : Math.max(2, Math.floor(wall.length / 4.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        const midBay = front && i === 2;
        if (midBay) {
          // Central arched entry + balcony ledge.
          roundArch(kit, wall, u, 0.3, lobby - 0.2, Math.min(2.4, bayW - 0.6), IRON, {
            lit: 0.85, opening: "portal",
          });
          kit.slab(wall, u - 1.4, u + 1.4, lobby - 0.1, lobby + 0.25, 0.55, TRIM);
          opening(kit, wall, u, lobby + 0.4, piano - 0.5, Math.min(1.8, bayW - 0.8), {
            lit: 0.5, frame: FRAME, surround: TRIM_C, hood: "flat",
          });
        } else {
          // Ground arched windows (Commons cue).
          roundArch(kit, wall, u, 0.45, lobby - 0.35, Math.min(1.7, bayW - 0.7), TRIM, {
            lit: 0.45, frame: FRAME,
          });
          opening(kit, wall, u, lobby + 0.45, piano - 0.45, Math.min(1.6, bayW - 0.75), {
            lit: 0.4, frame: FRAME, surround: TRIM_C, hood: "flat",
          });
        }
        opening(kit, wall, u, piano + 0.35, upper - 0.4, Math.min(1.6, bayW - 0.75), {
          lit: 0.35, frame: FRAME, surround: TRIM_C, hood: "flat",
        });
        opening(kit, wall, u, upper + 0.3, attic - 0.35, Math.min(1.2, bayW - 0.9), {
          lit: 0.25, frame: FRAME, surround: null,
        });
      }
      // Cornice + green copper flash under attic.
      kit.sill(wall, 0, wall.length, upper - 0.15, upper + 0.2, 0.35, COPPER);
      kit.sill(wall, 0, wall.length, attic - 0.2, attic + 0.25, 0.4, TRIM);
      // Deep bracketed cornice, then the balustrade: a rail along every side and flat balusters on the street face.
      kit.sill(wall, 0, wall.length, roof - 0.55, roof + 0.2, 0.55, TRIM);
      kit.sill(wall, 0, wall.length, roof + 0.78, roof + 1.0, 0.3, TRIM);
      if (front) {
        for (let i = 0; i <= 14; i++) {
          const u = 0.2 + (i / 14) * (wall.length - 0.4);
          kit.panel(wall, u - 0.13, u + 0.13, roof + 0.2, roof + 0.8, 0.3, TRIM);
        }
      }
    });
    // One low stone step at the door. The black 4 m deep fence slab that stood in front of the whole street
    // face (the "black plinth wedge" of review 4) is gone: it was a solid block, not a fence.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 1.8, mid + 1.8, 0.02, 0.28, 1.4, TRIM);
  },
};
