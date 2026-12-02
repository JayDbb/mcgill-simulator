/**
 * McConnell Arena / McConnell Winter Stadium (3883 University), modelled by hand: red brick
 * walls, a long green-copper barrel vault, and a glass atrium entrance. Lettering, crests and
 * logos are left out.
 *
 * Plan: the OSM outline of way/30176590. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the brick flank with the copper vault and
 * glass atrium; other sides and heights are guesses (pack height ~16 m).
 *
 * Frame: +s along the Commons SE flank so the copper vault sits on the rotated mass.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const MCCONNELL_ARENA_HEIGHT = {
  lobby: 4.2, eave: 12.5, vault: 19.5, atrium: 10.5,
} as const;

const AXIS: readonly [number, number] = [53.52, 35.21];
const ORIGIN: readonly [number, number] = [-572.24, -949.08];
const FRONT = edgeWall([0, 0], [64.06, 0]);

const WALL: Paint = brick("#8a4a3a");
const TRIM: Paint = stone("smooth", "#d0c8bc");
const COPPER: Paint = { surface: "copper", color: "#6a8a6a", kind: KIND.bare };
const GLASS: Paint = { surface: "smooth", color: "#a8c4d4", lit: 0.55, kind: KIND.bare };
const FRAME_METAL: Paint = { surface: "smooth", color: "#e8e8e8", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#6a6864" };
const FRAME = "#2a2826";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 50 && wall.origin[1]! < 2;
}

export const mcconnellArena: Landmark = {
  name: "mcconnell-arena",
  replaces: ["way/30176590"],
  build(kit) {
    kit.frame("mcconnell-arena", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/30176590");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, eave, vault, atrium } = MCCONNELL_ARENA_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);

    eachWall(outline, (wall) => {
      if (wall.length < 4) return;
      const front = isFront(wall);
      const bays = Math.max(2, Math.floor(wall.length / (front ? 8 : 10)));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        if (front && i < 2) continue;
        if (!front && i % 2 === 1) continue;
        opening(kit, wall, u, 1.2, lobby - 0.3, Math.min(2.2, bayW - 1.5), {
          lit: 0.25, frame: FRAME, surround: null,
        });
        opening(kit, wall, u, lobby + 0.5, eave - 1.2, Math.min(2.0, bayW - 1.8), {
          lit: 0.2, frame: FRAME, surround: null,
        });
      }
      kit.slab(wall, 0, wall.length, eave - 0.4, eave + 0.15, 0.3, TRIM);
    });

    // Glass atrium vestibule — Commons left (low u / may read left or right on screen).
    const atriumPoly = ccw([
      onWall(FRONT, 2, -0.1),
      onWall(FRONT, 18, -0.1),
      onWall(FRONT, 17, 9),
      onWall(FRONT, 3, 9),
    ]);
    kit.prism(atriumPoly, 0.05, atrium, FRAME_METAL, DECK, FRAME_METAL);
    const atriumFace: Wall = { ...FRONT, origin: onWall(FRONT, 0, 8.6) };
    for (let k = 0; k < 2; k++) {
      const y0 = 0.6 + k * 4.6;
      opening(kit, atriumFace, 7, y0, y0 + 4.0, 3.5, { lit: 0.65, frame: "#e8e8e8", surround: null });
      opening(kit, atriumFace, 13, y0, y0 + 4.0, 3.5, { lit: 0.65, frame: "#e8e8e8", surround: null });
    }
    kit.panel(FRONT, 3, 17, 0.4, atrium - 0.3, 0.2, GLASS);

    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 3.5, mid + 3.5, 0.1, lobby + 0.2, 1.8, { surface: "smooth", color: "#2a2826", kind: KIND.bare });
    opening(kit, FRONT, mid, 0.3, lobby - 0.2, 3.5, {
      lit: 0.7, frame: FRAME, opening: "portal", surround: null,
    });

    // Copper vault aligned to the local plan (ridge along +s), tight to the mass.
    kit.hipRoof(0.5, 63.5, 0.5, 48, eave + 0.05, vault - eave, COPPER);
  },
};
