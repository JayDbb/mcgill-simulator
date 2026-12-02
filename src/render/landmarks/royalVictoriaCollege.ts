/**
 * Royal Victoria College (way/46867133), the Edwardian women's residence beside the Strathcona
 * Music Building, modelled by hand: red brick over a rusticated stone base, stone string courses
 * and a bracketed cornice, rows of sash windows, wall dormers with little gables along the eave,
 * a steep slate mansard, round corner turrets with conical roofs, and a pedimented stone
 * entrance pavilion on the long Sherbrooke front.
 *
 * Verified from the pack: the outline (a U of three wings round a forecourt) and the height
 * (23.2 m). Approximated, from public knowledge of Edwardian residence halls and the pack's
 * facade override (brick, sash, slate, mansard): the storey heights, bay rhythm, brick colour,
 * the roof pitch, the turret positions (the two ends of the long front) and the pavilion
 * (centre of the long front). No photograph of this building is in the private reference set.
 * No lettering, crest or flag is drawn.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Kit, type P2, type Paint } from "./kit.ts";
import { skirtRoof, simplifyRing, inward } from "./campusShared.ts";
import type { Landmark } from "./landmark.ts";
import { cornerTurret, dentils } from "./ornament.ts";
import { eachWall, opening } from "./stonework.ts";
import { framed } from "./thrift.ts";
import { brick, stone } from "./weather.ts";

export const RVC_HEIGHT = { base: 1.9, eave: 17.4, ridge: 23.2 } as const;
const ROWS = [2.3, 6.1, 9.9, 13.7] as const;
const WALL: Paint = brick("#a34f3d");
const BASE: Paint = stone("rusticated", "#cfc8b8");
const TRIM: Paint = stone("smooth", "#d9d2c0");
const SLATE: Paint = { surface: "slate", color: "#6f7686" };
const DECK: Paint = { surface: "flat", color: "#5a5f6a" };
const FRAME = "#efe9dc";
const COPPER: Paint = { surface: "smooth", color: "#6f9a86", kind: KIND.bare };

export const royalVictoriaCollege: Landmark = {
  name: "royal-victoria-college",
  replaces: ["way/46867133"],
  build(kit: Kit) {
    kit.frame("royal-victoria-college");
    const building = kit.world.buildings.find((b) => b.id === "way/46867133");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as P2, [0, 0] as P2);
    kit.datum = kit.ground(centre);
    const { base, eave } = RVC_HEIGHT;

    kit.walls(outline, "ground", base, BASE);
    kit.walls(outline, base, eave, WALL);
    // The lid: the mansard is cut from a simplified ring and leaves bits of the outline open.
    kit.cap(outline, eave, DECK);
    kit.solid(outline, "ground", eave);

    // The long front: the longest wall that faces the street side (+d).
    let front: ReturnType<typeof edgeWall> | undefined;
    eachWall(outline, (wall) => {
      if (wall.out[1] > 0.5 && (!front || wall.length > front.length)) front = wall;
    });

    eachWall(outline, (wall) => {
      const len = wall.length;
      if (len < 3.2) return;
      // Windows in pairs where the wall is long, singles on short returns.
      const bays = Math.max(1, Math.floor(len / 3.3));
      const w = len / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * w;
        for (const [r, y0] of ROWS.entries()) {
          const top = y0 + (r === 0 ? 2.5 : 2.6);
          framed(kit, wall, u, y0, top, Math.min(1.25, w - 1.4), TRIM, { lit: 0.35, frame: FRAME });
        }
      }
      // String courses and the bracketed cornice.
      // Flat strips for the courses (a boxed slab costs six times as many triangles).
      kit.panel(wall, 0, len, base - 0.1, base + 0.3, 0.1, TRIM);
      kit.panel(wall, 0, len, 8.0, 8.3, 0.08, TRIM);
      kit.panel(wall, 0, len, 15.6, 15.9, 0.08, TRIM);
      kit.slab(wall, 0, len, eave - 0.5, eave + 0.25, 0.55, TRIM);
      if (len > 14) dentils(kit, wall, 0.3, len - 0.3, eave - 0.9, TRIM, 1.6, 0.3, 0.3);
      // Wall dormers rising from the eave, one over every second bay of a long wall.
      if (len >= 9) {
        for (let i = 1; i < bays - 1; i += 2) {
          const u = (i + 0.5) * w;
          kit.slab(wall, u - 0.95, u + 0.95, eave, eave + 2.9, 0.02, WALL, -2.6);
          kit.window(wall, u, eave + 0.45, eave + 2.3, 1.05, { lit: 0.3, surround: null, frame: FRAME });
          kit.pediment(wall, u - 1.15, u + 1.15, eave + 2.9, 1.15, 0.02, WALL, TRIM, 0.18);
        }
      }
    });

    // The roof: a slate mansard over the simplified outline.
    const ring = ccw(simplifyRing(outline, 3.5));
    skirtRoof(kit, ring, eave, 3.2, RVC_HEIGHT.ridge - eave, SLATE, DECK);

    // Round turrets with conical copper-green roofs at the ends of the long front.
    if (front) {
      for (const u of [0.6, front.length - 0.6]) {
        const p = onWall(front, u);
        const i = ring.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 3.5);
        const n: P2 = i >= 0 ? inward(ring, i) : [-front.out[0], -front.out[1]];
        const at: P2 = [p[0] + n[0] * 0.9, p[1] + n[1] * 0.9];
        cornerTurret(kit, at, 2.3, 9.2, eave + 2.6, WALL, COPPER, TRIM, RVC_HEIGHT.ridge + 4.2);
        for (const y0 of [11.3, 14.7]) {
          for (const k of [0, 1, 2]) {
            const a = (k / 3) * Math.PI * 2 + Math.atan2(front.out[1], front.out[0]);
            const wall = { origin: [at[0] + Math.cos(a) * 2.3, at[1] + Math.sin(a) * 2.3] as P2, along: [-Math.sin(a), Math.cos(a)] as P2, out: [Math.cos(a), Math.sin(a)] as P2 };
            kit.window(wall, 0, y0, y0 + 1.6, 0.8, { lit: 0.3, surround: null, frame: FRAME });
          }
        }
      }
      // The entrance pavilion: a gabled stone-trimmed bay with an arched doorway.
      const mid = front.length / 2;
      const bay = ccw([onWall(front, mid - 4.2, -0.05), onWall(front, mid + 4.2, -0.05), onWall(front, mid + 4.2, 1.7), onWall(front, mid - 4.2, 1.7)]);
      kit.prism(bay, "ground", eave, WALL, null);
      const face = { ...front, origin: onWall(front, 0, 1.7) };
      kit.panel(face, mid - 2.1, mid + 2.1, base - 0.2, 5.4, 0.05, TRIM);
      kit.halfDisc(face, mid, 5.4, 2.1, 0.08, TRIM, 6);
      opening(kit, face, mid, base, 5.2, 2.4, { opening: "portal", lit: 0.9, surround: null });
      kit.slab(face, mid - 3.6, mid + 3.6, base - 0.1, base + 0.3, 0.7, TRIM);
      for (const [r, y0] of ROWS.entries()) {
        if (r === 0) continue;
        for (const du of [-2.4, 0, 2.4]) framed(kit, face, mid + du, y0, y0 + 2.6, 1.15, TRIM, { lit: 0.35, frame: FRAME });
      }
      kit.slab(face, mid - 4.4, mid + 4.4, eave - 0.5, eave + 0.25, 0.5, TRIM, -0.1);
      kit.pediment(face, mid - 4.4, mid + 4.4, eave + 0.25, 3.0, 0.05, WALL, TRIM, 0.3);
      kit.window(face, mid, eave + 0.6, eave + 2.3, 1.2, { lit: 0.3, surround: null, frame: FRAME });
    }
  },
};
