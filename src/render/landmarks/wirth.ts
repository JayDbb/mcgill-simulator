/**
 * Elizabeth Wirth Music Building / New Music Building (FEAT-215.6), modelled by hand: a tall
 * grey concrete tower with a recessed glass lobby, deep horizontal slab belts, a blue glass
 * curtain wing, and a flat entrance canopy on the street corner.
 *
 * Plan: the OSM outline of way/80263149. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the street corner; other sides and heights
 * are guesses. Lettering and logos are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const WIRTH_HEIGHT = { lobby: 5.5, storey: 3.7, storeys: 8, roof: 37 } as const;

/** East-south street corner span — keeps the review camera off Strathcona Music. */
const FRONT = edgeWall([212.33, -274.11], [191.51, -264.69]);

const PANEL: Paint = stone("concrete", "#c4c0b8");
const DARK: Paint = stone("smooth", "#5a5854");
const GLASS_WALL: Paint = { surface: "smooth", color: "#3a5878", kind: KIND.bare };
const FRAME = "#9aa2aa";
const DECK: Paint = { surface: "flat", color: "#8a8680" };
const CANOPY: Paint = { surface: "smooth", color: "#e4e0d8", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#2a2c30", kind: KIND.bare };

const insidePoly = (p: readonly [number, number], poly: readonly (readonly [number, number])[]): boolean => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i]!;
    const [xj, zj] = poly[j]!;
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
};

export const wirth: Landmark = {
  name: "elizabeth-wirth",
  replaces: ["way/80263149"],
  build(kit) {
    kit.frame("elizabeth-wirth");
    const building = kit.world.buildings.find((b) => b.id === "way/80263149");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const, [0, 0] as const);
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, roof } = WIRTH_HEIGHT;
    kit.mass(outline, roof, PANEL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      // Tall continuous glass lobby (recessed look via dark surround portals).
      const portals = Math.max(1, Math.floor(wall.length / 5));
      for (let i = 0; i < portals; i++) {
        const u = ((i + 0.5) * wall.length) / portals;
        opening(kit, wall, u, 0.25, lobby - 0.3, Math.min(4.2, wall.length / portals - 0.4), {
          lit: 0.85, frame: FRAME, opening: "portal",
        });
      }
      kit.slab(wall, 0, wall.length, lobby - 0.05, lobby + 0.45, 0.55, CANOPY);
      for (let k = 0; k < storeys; k++) {
        const y0 = lobby + k * storey + 0.4;
        const y1 = lobby + (k + 1) * storey - 0.35;
        // A mullion rhythm: ~1.7 m panes separated by 0.35 m concrete mullions. The first pass
        // stretched one 4 m pane across each bay, which also stretched the muntin texture.
        const count = Math.max(1, Math.round(wall.length / 3.0));
        for (let i = 0; i < count; i++) {
          const u = ((i + 0.5) * wall.length) / count;
          opening(kit, wall, u, y0, y1, Math.min(2.4, wall.length / count - 0.45), {
            lit: 0.5, frame: FRAME, surround: null,
          });
        }
        // Deep pale slab belts every storey — the Commons tiered overhang cue.
        if (wall.length >= 6) kit.slab(wall, 0, wall.length, y1 - 0.05, y1 + 0.4, 0.7, CANOPY);
      }
      kit.slab(wall, 0, wall.length, roof - 0.55, roof + 0.25, 0.4, DARK);
    });
    const maxX = Math.max(...outline.map(([x]) => x));
    // Broad blue glass curtain on the north-east flank — fills silhouette against Strathcona stone.
    // Only along the flank that reaches the east edge: a slab the length of the whole bounding box
    // stood 50 m out in the open and walled off a path.
    const flank = outline.filter(([x]) => x > maxX - 8).map(([, z]) => z);
    const glass = ccw([
      [maxX - 1, Math.min(...flank) - 1],
      [maxX + 3, Math.min(...flank) - 1],
      [maxX + 3, Math.max(...flank) - 1],
      [maxX - 1, Math.max(...flank) - 1],
    ]);
    kit.prism(glass, "ground", roof - 4, GLASS_WALL, DECK, SHADE);
    kit.solid(glass, "ground", roof - 4);
    eachWall(ccw(glass), (wall) => {
      if (wall.length < 2) return;
      for (let k = 0; k < storeys + 1; k++) {
        const y0 = lobby * (k === 0 ? 0.1 : 1) + Math.max(0, k - 1) * storey + 0.5;
        const y1 = y0 + storey - 0.8;
        if (y1 > roof - 5) break;
        const count = Math.max(1, Math.round(wall.length / 3.0));
        for (let i = 0; i < count; i++) {
          opening(kit, wall, ((i + 0.5) * wall.length) / count, y0, y1, Math.min(2.4, wall.length / count - 0.4), {
            lit: 0.55, frame: "#6a7888", surround: null,
          });
        }
      }
    });
    // Deep flat entrance canopy on the east-south corner.
    const mid = FRONT.length / 2;
    kit.slab(FRONT, mid - 6, mid + 6, lobby - 0.05, lobby + 0.55, 5.5, CANOPY);
    for (const side of [-1, 1, 0] as const) {
      kit.slab(FRONT, mid + side * 4.5 - 0.2, mid + side * 4.5 + 0.2, 0.1, lobby - 0.05, 5.0, DARK);
    }
    // Low roof plant on the tower. The first pass spanned the bounding box minus a margin, which
    // overhung the outline like a huge lean-to; keep it a small box at the centroid, and only if
    // all four corners are inside the walls.
    const half = 3.5;
    const corners = [[-half, -half], [half, -half], [half, half], [-half, half]] as const;
    if (corners.every(([dx, dz]) => insidePoly([centre[0] + dx, centre[1] + dz], outline))) {
      kit.box(centre[0] - half, centre[0] + half, centre[1] - half, centre[1] + half, roof, roof + 2.2, DARK, DECK);
    }
  },
};
