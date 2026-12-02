/**
 * Elspeth Angus and Duncan McIntyre Houses (3674–3690 Peel), modelled by hand: brown stone
 * with a projecting bay, a dark porch, a conical corner turret and a complex dark roof.
 * Lettering is left out.
 *
 * Plan: the OSM outline of way/340264125. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the Peel front; other sides and heights
 * are guesses (pack height ~13.7 m).
 *
 * Frame: +s along the Peel face so roofs sit on the rotated mass.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, ngon, onWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const ANGUS_MCINTYRE_HEIGHT = {
  lobby: 4.2, storey: 3.5, storeys: 2, eave: 11.5, ridge: 15.5, turret: 13.5, turretCap: 18.5,
} as const;

const AXIS: readonly [number, number] = [16.76, -22.78];
const ORIGIN: readonly [number, number] = [-385.93, -27.87];
const FRONT = edgeWall([0, 0], [28.28, 0]);

const WALL: Paint = stone("greystone", "#8a6a4a");
const TRIM: Paint = stone("smooth", "#c4b090");
const SLATE: Paint = { surface: "slate", color: "#3a3834", kind: KIND.bare };
const GREEN_CONE: Paint = { surface: "copper", color: "#5a7a5a", kind: KIND.bare };
const WOOD: Paint = { surface: "smooth", color: "#3a2a1a", kind: KIND.bare };
const DECK: Paint = { surface: "slate", color: "#3a3834", kind: KIND.bare };
const FRAME = "#2a2018";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 24 && wall.origin[1]! < 1;
}

export const angusMcIntyre: Landmark = {
  name: "angus-mcintyre-houses",
  replaces: ["way/340264125"],
  build(kit) {
    kit.frame("angus-mcintyre-houses", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/340264125");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, ridge, turret, turretCap } = ANGUS_MCINTYRE_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);

    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const bays = front ? 6 : Math.max(1, Math.floor(wall.length / 5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        if (front && (i === 1 || i === 2)) continue; // porch / bay
        if (!front && i % 2 === 1) continue;
        opening(kit, wall, u, 0.6, lobby - 0.4, Math.min(1.35, bayW - 0.85), {
          lit: 0.35, frame: FRAME, surround: "#c4b090", hood: "flat",
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.35;
          const y1 = lobby + (k + 1) * storey - 0.4;
          opening(kit, wall, u, y0, y1, Math.min(1.25, bayW - 0.9), {
            lit: 0.3, frame: FRAME, surround: "#c4b090", hood: "flat",
          });
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.3, eave + 0.15, 0.28, TRIM);
    });

    const L = FRONT.length;
    // Dark wooden porch — Commons left of the bay.
    const porch = ccw([
      onWall(FRONT, L * 0.55, -0.05),
      onWall(FRONT, L * 0.82, -0.05),
      onWall(FRONT, L * 0.80, 3.2),
      onWall(FRONT, L * 0.57, 3.2),
    ]);
    kit.prism(porch, lobby - 0.2, lobby + 0.35, WOOD, WOOD, WOOD);
    for (const u of [L * 0.60, L * 0.70, L * 0.78] as const) {
      kit.slab(FRONT, u - 0.18, u + 0.18, 0.1, lobby - 0.15, 3.0, WOOD);
    }
    kit.slab(FRONT, L * 0.56, L * 0.81, 0.05, 0.45, 2.8, TRIM);

    // Projecting multi-sided bay — Commons centre.
    const bay = ccw([
      onWall(FRONT, L * 0.28, -0.05),
      onWall(FRONT, L * 0.48, -0.05),
      onWall(FRONT, L * 0.46, 3.6),
      onWall(FRONT, L * 0.38, 4.4),
      onWall(FRONT, L * 0.30, 3.6),
    ]);
    kit.prism(bay, lobby - 0.1, eave - 0.2, WALL, TRIM, WALL);
    for (const [t, depth] of [[0.32, 3.5], [0.38, 4.2], [0.44, 3.5]] as const) {
      const face: Wall = { ...FRONT, origin: onWall(FRONT, 0, depth) };
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.35;
        const y1 = lobby + (k + 1) * storey - 0.4;
        opening(kit, face, L * t, y0, y1, 1.15, {
          lit: 0.4, frame: FRAME, surround: "#c4b090", hood: "flat",
        });
      }
    }

    // Conical corner turret — Commons right silhouette (pushed out so it reads from Peel).
    const ts = L - 1.2;
    const td = -1.8;
    const drum = ngon(ts, td, 3.2, 12);
    kit.mass(drum, turret, WALL, DECK);
    for (let i = 0; i < 12; i += 2) {
      const a = drum[i]!;
      const b = drum[(i + 1) % 12]!;
      const wall: Wall = edgeWall(a, b);
      const half = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
      opening(kit, wall, half, lobby + 0.4, lobby + storey - 0.4, 1.0, {
        lit: 0.35, frame: FRAME, surround: null,
      });
      opening(kit, wall, half, lobby + storey + 0.4, eave - 0.5, 0.9, {
        lit: 0.3, frame: FRAME, surround: null,
      });
    }
    kit.hipRoof(ts - 3.4, ts + 3.4, td - 3.4, td + 3.4, turret, turretCap - turret + 1.5, GREEN_CONE);

    // Dark complex roof + chimneys.
    kit.prism(outline, eave, eave + 1.8, SLATE, SLATE, SLATE);
    kit.hipRoof(1, 27, 1, 12.5, eave + 1.8, ridge - eave - 1.8, SLATE);
    kit.pediment(FRONT, L * 0.15, L * 0.35, eave + 0.1, 2.8, 0.3, WALL, SLATE, 0.25);
    kit.box(6, 7.2, 5, 6.2, ridge - 1.5, ridge + 2.5, WALL, TRIM);
  },
};
