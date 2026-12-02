/**
 * Fine Arts Core Education (F.A.C.E.) / Montreal High School, modelled by hand: cream stone
 * U-courtyard block with a recessed Ionic colonnade, pediment, three arched portals, dense
 * window grid and a green copper cornice. Lettering is left out.
 *
 * Plan: the OSM outline of way/80253182. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the University Street courtyard elevation;
 * other sides and heights are guesses (pack height ~22.7 m).
 *
 * Frame: +s along the long south courtyard span; out toward the street (−d).
 */
import { KIND } from "../facades/geometry.ts";
import { simplifyRing } from "./campusShared.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const FACE_HEIGHT = {
  lobby: 4.2, storey: 3.5, storeys: 4, eave: 19.8, pediment: 24.2,
} as const;

const AXIS: readonly [number, number] = [30.38, -44.2];
const ORIGIN: readonly [number, number] = [7.73, -270.64];
/** South courtyard span (Commons University Street front). */
const FRONT = edgeWall([0, 0], [53.63, 0]);

const WALL: Paint = stone("smooth", "#d8d0c0");
const BAND: Paint = stone("smooth", "#c4bbb0");
const TRIM: Paint = stone("smooth", "#e8e2d6");
const COPPER: Paint = { surface: "copper", color: "#ffffff", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8680" };
const COLUMN = "#e6e0d4";
const FRAME = "#2a2826";

export const faceSchool: Landmark = {
  name: "face-school",
  replaces: ["way/80253182"],
  build(kit) {
    kit.frame("face-school", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/80253182");
    if (!building) return;
    const outline = ccw(simplifyRing(kit.outline(building), 4));
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, pediment } = FACE_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);

    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const south = wall.out[1]! < -0.7 && wall.length > 20;
      const bays = Math.max(2, Math.floor(wall.length / (south ? 3.6 : 5.0)));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        // Leave the central colonnade bay blank on the long south face.
        if (south && Math.abs(u - wall.length * 0.5) < 8) continue;
        opening(kit, wall, u, 0.45, lobby - 0.4, Math.min(1.7, bayW - 0.7), {
          lit: 0.4, frame: FRAME, surround: south ? "#e8e2d6" : null, ...(south ? { hood: "flat" as const } : {}),
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.35;
          const y1 = lobby + (k + 1) * storey - 0.4;
          // PERF-503: the stone surround is only drawn on the long street front; elsewhere a bare pane.
          opening(kit, wall, u, y0, y1, Math.min(1.55, bayW - 0.75), {
            lit: 0.3, frame: FRAME, surround: south ? "#e8e2d6" : null,
          });
        }
      }
      // Horizontal stone banding (Commons cue): one flat strip each (a 20 cm relief is under 2 art pixels).
      for (const y of [lobby, lobby + storey, lobby + storey * 2, lobby + storey * 3] as const) {
        kit.panel(wall, 0, wall.length, y - 0.08, y + 0.16, 0.12, BAND);
      }
      kit.sill(wall, 0, wall.length, eave - 0.35, eave + 0.25, 0.45, COPPER);
    });

    const L = FRONT.length;
    const mid = L * 0.5;

    // Recessed colonnade bay with pediment (Commons signature — no lettering).
    const depth = 3.2;
    const bay = ccw([
      onWall(FRONT, mid - 9.5, -0.05),
      onWall(FRONT, mid + 9.5, -0.05),
      onWall(FRONT, mid + 9.5, depth),
      onWall(FRONT, mid - 9.5, depth),
    ]);
    kit.prism(bay, 0.05, eave + 0.1, WALL, DECK, WALL);
    const face: Wall = { ...FRONT, origin: onWall(FRONT, 0, depth) };
    kit.pediment(FRONT, mid - 10.2, mid + 10.2, eave + 0.05, pediment - eave, depth + 0.4, WALL, TRIM, 0.45);

    // Four tall columns across the piano nobile (Commons Ionic colonnade cue).
    for (const du of [-6.4, -2.15, 2.15, 6.4] as const) {
      const [s, d] = onWall(FRONT, mid + du, depth - 0.2);
      kit.column(s, d, 0.55, lobby + 0.15, lobby + storey * 2 + 0.8, COLUMN, 8, 0.1, 0.9);
    }
    // Iron balcony rails between columns.
    for (const y of [lobby + storey - 0.1, lobby + storey * 2 - 0.1] as const) {
      kit.slab(face, mid - 7.8, mid + 7.8, y, y + 0.4, 0.7, { surface: "smooth", color: "#1c1f27", kind: KIND.bare });
    }
    // Window grid behind the colonnade.
    for (const du of [-4.3, 0, 4.3] as const) {
      for (let k = 0; k < 2; k++) {
        const y0 = lobby + k * storey + 0.55;
        opening(kit, face, mid + du, y0, y0 + storey - 0.95, 2.5, {
          lit: 0.35, frame: FRAME, surround: "#e8e2d6",
        });
      }
    }

    // Three tall arched ground portals (Commons cue).
    for (const du of [-4.6, 0, 4.6] as const) {
      const u = mid + du;
      const spring = lobby - 0.2;
      kit.panel(face, u - 1.5, u + 1.5, 0.25, spring + 0.1, 0.12, TRIM);
      roundArch(kit, face, u, 0.4, spring, 2.8, TRIM, {
        lit: 0.6, frame: FRAME, surround: "#e8e2d6", opening: "portal",
      });
      kit.halfDisc(face, u, spring, 1.65, 0.28, TRIM, 8);
      kit.halfDisc(face, u, spring, 1.25, 0.35, { surface: "smooth", color: "#101218", kind: KIND.bare }, 8);
    }

    // Wing tips: slight forward piers so the U reads.
    for (const t of [0.12, 0.88] as const) {
      const u = L * t;
      const tip = ccw([
        onWall(FRONT, u - 4.5, -0.05),
        onWall(FRONT, u + 4.5, -0.05),
        onWall(FRONT, u + 4.5, 2.4),
        onWall(FRONT, u - 4.5, 2.4),
      ]);
      kit.prism(tip, 0.05, eave, WALL, DECK, WALL);
      const tipFace: Wall = { ...FRONT, origin: onWall(FRONT, 0, 2.35) };
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.4;
        opening(kit, tipFace, u, y0, y0 + storey - 0.85, 2.2, {
          lit: 0.3, frame: FRAME, surround: "#e8e2d6",
        });
      }
    }

    // Low street retaining feel under the courtyard.
    kit.slab(FRONT, 2, L - 2, 0.05, 0.9, 4.5, { surface: "smooth", color: "#9a968e", kind: KIND.bare });
  },
};
