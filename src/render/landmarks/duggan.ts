/**
 * Duggan House / Braehead (3724 McTavish), modelled by hand: a greystone mansion with a
 * complex gabled roof and a dark round corner turret. Lettering is left out.
 *
 * Plan: the OSM outline of way/340263720 (the rounded south-east bulge is the turret). Openly
 * licensed photograph (docs/provenance/landmark-references.json) shows the hillside front;
 * other sides and heights are guesses.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, ngon, type P2, type Paint, type Wall } from "./kit.ts";
import { frontGable } from "./houseRoofs.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, spire } from "./stonework.ts";

export const DUGGAN_HEIGHT = { lobby: 4.2, storey: 3.6, storeys: 2, eave: 11.8, ridge: 16.5, turret: 13.6, turretCap: 18.4 } as const;

/**
 * Frame: +s along the long hillside face (Commons view), +d into the plan, origin at that face's west end, so the
 * roofs sit square on the rotated greystone block. Verified: the OSM outline is a 21 x 16 m block with a rounded
 * bulge at the east end of the face; the old frame was world-aligned, so its roof was a world-aligned pyramid.
 */
const AXIS: readonly [number, number] = [11.84, -17.23];
const ORIGIN: readonly [number, number] = [-447.32, -125.35];
const FRONT = edgeWall([0, 0], [20.91, 0]);

/** Round corner turret from the OSM bulge, in world metres (its 12 corners stay world-aligned, as before the frame turned). */
const TURRET = { x: -431.5, z: -141.5, r: 3.4 } as const;

const WALL: Paint = stone("greystone", "#c8c2b6");
const TRIM: Paint = stone("smooth", "#d8d2c4");
const SLATE: Paint = { surface: "slate", color: "#3a4048", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8478" };
const FRAME = "#2a2824";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 18 && wall.out[1] < -0.5;
}

export const duggan: Landmark = {
  name: "duggan-house",
  replaces: ["way/340263720"],
  build(kit) {
    kit.frame("duggan-house", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/340263720");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, ridge, turret, turretCap } = DUGGAN_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const bays = front ? 5 : Math.max(1, Math.floor(wall.length / 5.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        if (!front && i % 2 === 1) continue;
        const spec = front ? { frame: FRAME, surround: "#d8d2c4", hood: "flat" as const } : { frame: FRAME, surround: null };
        opening(kit, wall, u, 0.6, lobby - 0.4, Math.min(1.5, bayW - 0.9), { lit: 0.4, ...spec });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, Math.min(1.4, bayW - 0.95), { lit: 0.35, ...spec });
        }
      }
      kit.sill(wall, 0, wall.length, eave - 0.35, eave + 0.2, 0.32, TRIM);
    });
    // Main roof: a hip over the whole block, square to the plan, with two steep cross gables on the face.
    kit.hipRoof(-0.4, 21.8, -0.3, 15.8, eave + 0.15, ridge - eave, SLATE);
    for (const [u0, u1, rise] of [[7.0, 14.0, 3.7], [1.4, 5.8, 3.0]] as const) {
      frontGable(kit, FRONT, u0, u1, eave + 0.2, rise, 6.2, WALL, SLATE);
      const u = (u0 + u1) / 2;
      opening(kit, FRONT, u, eave + 0.7, eave + rise * 0.55, 0.9, { lit: 0.3, frame: FRAME, surround: null });
    }
    // Dark round corner turret — the silhouette that names the house.
    const ring = (r: number): P2[] => ngon(TURRET.x, TURRET.z, r, 12).map((p) => kit.toFrame(p));
    const drum = ring(TURRET.r);
    kit.mass(drum, turret, WALL, DECK);
    for (let i = 0; i < 12; i += 2) {
      const a = drum[i]!;
      const b = drum[(i + 1) % 12]!;
      const wall = edgeWall(a, b);
      opening(kit, wall, wall.length / 2, lobby + 0.3, lobby + storey - 0.4, Math.min(1.2, wall.length - 0.3), {
        lit: 0.4, frame: FRAME, surround: null,
      });
      opening(kit, wall, wall.length / 2, lobby + storey + 0.3, lobby + storey * 2 - 0.5, Math.min(1.1, wall.length - 0.35), {
        lit: 0.35, frame: FRAME, surround: null,
      });
    }
    spire(kit, ring(TURRET.r * 1.08), turret + 0.1, turretCap, SLATE);
  },
};
