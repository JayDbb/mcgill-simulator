/**
 * The Rutherford Physics Building (way/21341559), modelled by hand as a four-storey grey stone
 * teaching block: a rusticated base, tall windows under pale lintels in four rows, string courses
 * and a bracketed cornice, a low slate hip roof with wall dormers and two chimneys, and a
 * four-column pedimented portico at the middle of the front.
 *
 * Verified from the pack: the outline (a 60 x 26 m bar) and the height (22.5 m). Approximated,
 * from public knowledge only (no photograph of this building is in the private reference set,
 * and its real roofline, tower or entrance details are NOT verified: treat the portico, the
 * dormers and the chimneys as a plausible Edwardian college type, not a likeness): the storey
 * rows, the stone and slate colours, the roof pitch and which long wall is the front (the one
 * that faces the middle of the campus). Not to be confused with the Rutherford Park pitch
 * (`rutherford.ts`). No lettering, crest or flag is drawn.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, ngon, onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { skirtRoof, simplifyRing } from "./campusShared.ts";
import type { Landmark } from "./landmark.ts";
import { dentils } from "./ornament.ts";
import { eachWall } from "./stonework.ts";
import { framed } from "./thrift.ts";
import { stone } from "./weather.ts";

export const PHYSICS_HEIGHT = { base: 1.7, eave: 15.6, ridge: 22.5 } as const;
const ROWS = [2.3, 6.1, 9.9, 13.0] as const;
const WALL: Paint = stone("greystone", "#aeaaa0");
const BASE: Paint = stone("rusticated", "#9c988e");
const TRIM: Paint = stone("smooth", "#d8d3c6");
const SLATE: Paint = { surface: "slate", color: "#59606e" };
const DECK: Paint = { surface: "flat", color: "#4c525e" };
const FRAME = "#2f3a3a";

export const rutherfordPhysics: Landmark = {
  name: "rutherford-physics",
  replaces: ["way/21341559"],
  build(kit: Kit) {
    kit.frame("rutherford-physics");
    const building = kit.world.buildings.find((b) => b.id === "way/21341559");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as P2, [0, 0] as P2);
    kit.datum = kit.ground(centre);
    const { base, eave, ridge } = PHYSICS_HEIGHT;

    kit.walls(outline, "ground", base, BASE);
    kit.walls(outline, base, eave, WALL);
    kit.solid(outline, "ground", eave);

    // The front: of the long walls, the one that faces the middle of the campus (the frame's origin).
    const toCampus: P2 = [-centre[0], -centre[1]];
    const norm = Math.hypot(...toCampus) || 1;
    let front: (Wall & { length: number }) | undefined;
    let best = -Infinity;
    eachWall(outline, (wall) => {
      if (wall.length < 20) return;
      const face = (wall.out[0] * toCampus[0] + wall.out[1] * toCampus[1]) / norm;
      if (face > best) { best = face; front = wall; }
    });

    eachWall(outline, (wall) => {
      const len = wall.length;
      if (len < 3) return;
      const bays = Math.max(1, Math.floor(len / 3.6));
      const w = len / bays;
      const skip = (u: number): boolean => wall === front && Math.abs(u - len / 2) < 6.2;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * w;
        for (const [r, y0] of ROWS.entries()) {
          if (skip(u)) continue;
          framed(kit, wall, u, y0, y0 + (r === 3 ? 2.0 : 2.9), Math.min(1.3, w - 1.5), TRIM, { lit: 0.35, frame: FRAME });
        }
      }
      kit.panel(wall, 0, len, base - 0.1, base + 0.3, 0.1, TRIM);
      kit.panel(wall, 0, len, 5.5, 5.8, 0.08, TRIM);
      kit.panel(wall, 0, len, 9.3, 9.6, 0.08, TRIM);
      kit.panel(wall, 0, len, 12.4, 12.7, 0.08, TRIM);
      kit.slab(wall, 0, len, eave - 0.5, eave + 0.25, 0.55, TRIM);
      if (len > 14) dentils(kit, wall, 0.3, len - 0.3, eave - 0.9, TRIM, 1.6, 0.3, 0.3);
      // Wall dormers on the long fronts.
      if (len >= 20) {
        for (const f of [0.18, 0.34, 0.66, 0.82]) {
          const u = len * f;
          kit.slab(wall, u - 0.95, u + 0.95, eave, eave + 2.9, 0.02, WALL, -3);
          kit.window(wall, u, eave + 0.45, eave + 2.3, 1.05, { lit: 0.3, surround: null, frame: FRAME });
          kit.pediment(wall, u - 1.15, u + 1.15, eave + 2.9, 1.0, 0.02, WALL, TRIM, 0.18);
        }
      }
    });

    // A low slate hip roof; the flat ridge deck carries two chimneys.
    const ring = ccw(simplifyRing(outline, 3));
    skirtRoof(kit, ring, eave, 11, ridge - eave, SLATE, DECK);
    if (front) {
      for (const du of [-14, 14]) {
        const p = onWall(front, front.length / 2 + du, -13);
        kit.prism(ngon(p[0], p[1], 0.9, 4, Math.PI / 4), ridge - 0.5, ridge + 2.6, WALL, TRIM);
      }
      // The portico: four columns under a pediment, in front of a stone entrance bay.
      const mid = front.length / 2;
      const out = 3.2;
      const bay = ccw([onWall(front, mid - 5.6, -0.05), onWall(front, mid + 5.6, -0.05), onWall(front, mid + 5.6, 0.7), onWall(front, mid - 5.6, 0.7)]);
      kit.prism(bay, "ground", eave + 0.1, WALL, null);
      const face: Wall = { ...front, origin: onWall(front, 0, 0.7) };
      kit.panel(face, mid - 1.5, mid + 1.5, base, 5.0, 0.05, { surface: "smooth", color: "#2a2622", kind: KIND.bare });
      kit.halfDisc(face, mid, 5.0, 1.5, 0.07, TRIM, 6);
      kit.window(face, mid, base + 0.1, 4.9, 2.4, { lit: 0.8, surround: null, opening: "portal", frame: FRAME });
      const floor = ccw([onWall(front, mid - 5.4, 0), onWall(front, mid + 5.4, 0), onWall(front, mid + 5.4, out + 0.6), onWall(front, mid - 5.4, out + 0.6)]);
      kit.prism(floor, "ground", 0.7, TRIM, TRIM);
      for (const du of [-4.5, -1.5, 1.5, 4.5]) {
        const c = onWall(front, mid + du, out);
        kit.column(c[0], c[1], 0.42, 0.7, 5.6, "#d6d2c6", 10);
      }
      const entab = ccw([onWall(front, mid - 5.6, 0), onWall(front, mid + 5.6, 0), onWall(front, mid + 5.6, out + 0.8), onWall(front, mid - 5.6, out + 0.8)]);
      kit.prism(entab, 5.6, 6.4, TRIM, TRIM, TRIM);
      const gable: Wall = { ...front, origin: onWall(front, 0, out + 0.8) };
      kit.pediment(gable, mid - 5.6, mid + 5.6, 6.4, 1.8, 0.02, WALL, TRIM, 0.3);
      // Two storeys of windows on the bay above the portico, and a gable at the eave.
      for (const y0 of [ROWS[2], ROWS[3]]) {
        for (const du of [-3.6, 0, 3.6]) framed(kit, face, mid + du, y0, y0 + (y0 === ROWS[3] ? 2.0 : 2.9), 1.3, TRIM, { lit: 0.35, frame: FRAME });
      }
      kit.slab(face, mid - 5.8, mid + 5.8, eave - 0.5, eave + 0.25, 0.4, TRIM, -0.1);
      kit.pediment(face, mid - 5.8, mid + 5.8, eave + 0.25, 3.0, 0.05, WALL, TRIM, 0.3);
      kit.window(face, mid, eave + 0.7, eave + 2.3, 1.2, { lit: 0.3, surround: null, frame: FRAME });
    }
  },
};
