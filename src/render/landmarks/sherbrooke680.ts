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
import { type P2, type Paint, type Wall } from "./kit.ts";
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
const CROWN: Paint = { surface: "smooth", color: "#4f6174", kind: KIND.bare };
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
    eachWall(outline, (w) => walls.push(w));
    const main = walls.reduce((a, b) => (b.length > a.length ? b : a));
    for (const wall of walls) {
      if (wall.length < 6) continue;
      // The curtain above the lobby is the mass's own wall (the same glass colour): no second layer over it.
      kit.panel(wall, 0.15, wall.length - 0.15, 0.25, lobby - 0.25, 0.1, GLASS_LIT);
      if (wall === main) {
        const portals = Math.max(1, Math.floor(wall.length / 10));
        for (let i = 0; i < portals; i++) {
          const u = ((i + 0.5) * wall.length) / portals;
          opening(kit, wall, u, 0.4, lobby - 0.5, Math.min(2.8, wall.length / portals - 1.2), {
            lit: 0.85, frame: FRAME, opening: "portal", surround: null,
          });
        }
      }
      // Bronze bands on every face (Commons wrap-around spandrels), every second storey: a band a storey was 2 px apart at 60 m.
      if (wall.length > 8) for (let y = lobby; y < roof - 1.5; y += band * 2) {
        // One flat strip: a 14 cm boxed slab costs six times the triangles and shows as the same band from the street.
        kit.panel(wall, 0.1, wall.length - 0.1, y - 0.1, y + 0.2, 0.14, BRONZE);
      }
      // Dark mullion strips so the curtain wall is not a flat slab.
      if (wall.length > 10) {
        const bays = Math.max(2, Math.floor(wall.length / 9));
        const bay = wall.length / bays;
        for (let i = 0; i <= bays; i++) {
          const u = Math.min(wall.length - 0.12, Math.max(0.12, i * bay));
          kit.panel(wall, u - 0.12, u + 0.12, lobby + 0.1, roof - 0.5, 0.08, MULLION);
        }
      }
      kit.panel(wall, 0, wall.length, roof - 0.5, roof + 0.15, 0.28, DARK);
    }

    // Entrance canopy: a bronze-edged slab over the doors of the longest face, so the street front has a clear way in.
    kit.slab(main, main.length / 2 - 6.5, main.length / 2 + 6.5, lobby - 1.1, lobby - 0.5, 2.8, BRONZE);
    // Set-back mechanical crown with a bronze eyebrow: the roofline steps in instead of ending flat.
    const mid = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const, [0, 0] as const);
    const crown = outline.map((p): P2 => [mid[0] + (p[0] - mid[0]) * 0.62, mid[1] + (p[1] - mid[1]) * 0.62]);
    kit.prism(crown, roof + 0.15, roof + 6, CROWN, DECK);
    kit.solid(crown, roof + 0.15, roof + 6);
    eachWall(crown, (wall) => {
      if (wall.length > 6) kit.panel(wall, 0.2, wall.length - 0.2, roof + 4.6, roof + 5.3, 0.1, BRONZE);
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
      kit.panel(best.wallA, best.wallA.length - 0.5, best.wallA.length - 0.12, 0.2, roof + 0.25, 0.45, BRONZE);
      kit.panel(best.wallB, 0.12, 0.5, 0.2, roof + 0.25, 0.45, BRONZE);
    }
  },
};
