/**
 * Sherbrooke 680 (McGill University), modelled by hand: a tall blue-glass curtain tower with
 * bronze storey bands, mullion strips and a sharp street-corner prow. Lettering and shop signs
 * are left out.
 *
 * Plan: the OSM outline of way/372921057. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the corner glass curtain from the street;
 * other sides and the exact floor count are guesses (pack height ~83 m).
 */
import { KIND } from "../facades/geometry.ts";
import { type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const SHERBROOKE_680_HEIGHT = {
  lobby: 6.2, band: 7.0, roof: 83.0,
} as const;

const GLASS: Paint = { surface: "smooth", color: "#6a88a4", kind: KIND.bare };
const GLASS_LIT: Paint = { surface: "smooth", color: "#8aacc4", kind: KIND.bare };
const MULLION: Paint = { surface: "smooth", color: "#3a4650", kind: KIND.bare };
const BRONZE: Paint = { surface: "smooth", color: "#b89450", kind: KIND.bare };
const DARK: Paint = { surface: "smooth", color: "#2a3038", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#6a7078" };
const FRAME = "#8a7860";

type LongWall = Wall & { length: number };

export const sherbrooke680: Landmark = {
  name: "sherbrooke-680",
  replaces: ["way/372921057"],
  build(kit) {
    kit.frame("sherbrooke-680");
    const building = kit.world.buildings.find((b) => b.id === "way/372921057");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, band, roof } = SHERBROOKE_680_HEIGHT;
    kit.mass(outline, roof, GLASS, DECK);

    const walls: LongWall[] = [];
    eachWall(outline, (wall) => {
      walls.push(wall);
      if (wall.length < 2.5) return;
      // The curtain above the lobby is the mass's own wall (the same glass colour): no second layer over it.
      kit.panel(wall, 0.15, wall.length - 0.15, 0.25, lobby - 0.25, 0.1, GLASS_LIT);
      if (wall.length > 12) {
        const portals = Math.max(1, Math.floor(wall.length / 10));
        for (let i = 0; i < portals; i++) {
          const u = ((i + 0.5) * wall.length) / portals;
          opening(kit, wall, u, 0.4, lobby - 0.5, Math.min(2.8, wall.length / portals - 1.2), {
            lit: 0.85, frame: FRAME, opening: "portal", surround: null,
          });
        }
      }
      // Bronze bands on every face (Commons wrap-around spandrels).
      for (let y = lobby; y < roof - 1.5; y += band) {
        // One flat strip: a 14 cm boxed slab costs six times the triangles and shows as the same band from the street.
        kit.panel(wall, 0.1, wall.length - 0.1, y - 0.1, y + 0.2, 0.14, BRONZE);
      }
      // Dark mullion strips + lit panes so the curtain wall is not a flat slab.
      if (wall.length > 8) {
        const bays = Math.max(2, Math.floor(wall.length / 4.2));
        const bay = wall.length / bays;
        for (let i = 0; i <= bays; i++) {
          const u = Math.min(wall.length - 0.12, Math.max(0.12, i * bay));
          kit.panel(wall, u - 0.12, u + 0.12, lobby + 0.1, roof - 0.5, 0.08, MULLION);
        }
        for (let i = 0; i < bays; i++) {
          const u0 = i * bay + 0.35;
          const u1 = (i + 1) * bay - 0.35;
          if (u1 <= u0) continue;
          // One lit glass strip mid-height per bay — grid read without a hole per floor.
          kit.panel(wall, u0, u1, lobby + band * 2, lobby + band * 2 + 4.5, 0.07, GLASS_LIT);
          kit.panel(wall, u0, u1, lobby + band * 5, lobby + band * 5 + 4.5, 0.07, GLASS_LIT);
          kit.panel(wall, u0, u1, lobby + band * 8, Math.min(roof - 2, lobby + band * 8 + 4.5), 0.07, GLASS_LIT);
        }
      }
      kit.slab(wall, 0, wall.length, roof - 0.5, roof + 0.15, 0.28, DARK);
    });

    // Sharp street-corner prow fin.
    let best: { wallA: LongWall; wallB: LongWall; score: number } | null = null;
    for (let i = 0; i < walls.length; i++) {
      const a = walls[i]!;
      const b = walls[(i + 1) % walls.length]!;
      if (a.length < 6 || b.length < 6) continue;
      const facingSE = a.out[0] + b.out[0] + a.out[1] + b.out[1];
      const turn = Math.hypot(a.along[0] - b.along[0], a.along[1] - b.along[1]);
      const score = turn - facingSE * 0.15;
      if (!best || score < best.score) best = { wallA: a, wallB: b, score };
    }
    if (best) {
      kit.slab(best.wallA, best.wallA.length - 0.5, best.wallA.length - 0.12, 0.2, roof + 0.25, 0.45, BRONZE);
      kit.slab(best.wallB, 0.12, 0.5, 0.2, roof + 0.25, 0.45, BRONZE);
    }
  },
};
