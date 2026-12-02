/**
 * The planted island in front of the Arts Building steps: a teardrop bed of mixed red, white and pink
 * flowers among green foliage in a low rough-stone curb, burgundy and box shrubs at its ends, and a stone urn on its
 * pedestal on the axis of the steps. The bed is deliberately a plain naturalistic planting, not a
 * ringed or striped disc: the
 * project shows no crest, shield or logo on the campus (AGENT.md, docs/art-direction.md).
 *
 * Place: the grass island between the two drive arms already exists in the ground layer; the
 * bed is centred on its wide end, found by eye from a top-down render, so its position and size
 * are approximations. Plants are `KIND.leaf`: they follow the season and take a snow dusting in
 * winter, as a real bed lies under snow; the stone stays bare.
 */
import { KIND } from "../facades/geometry.ts";
import { LEAF_KIND, leafPaint } from "../facades/season.ts";
import { ARTS_AXIS, MID, PORTICO_FRONT } from "./arts.ts";
import { ccw, ngon, rect, type Kit, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

const CURB: Paint = { surface: "rusticated", color: "#b9b7b0", kind: KIND.bare };
const CURB_TOP: Paint = { surface: "smooth", color: "#c9c6bd", kind: KIND.bare };
// The planting follows the season (facades/season.ts, `KIND.leaf`): flowers go in winter and turn brown
// in autumn, the bed's ground cover browns, the clipped dark shrubs and box stay green and take snow.
const RED = "#d92b34";
const WHITE = "#f4efe4";
const PINK = "#e88fa6";
const FOLIAGE: Paint = leafPaint("#4f7f3c", LEAF_KIND.groundCover);
const LEAF = "#7aa250";
const SHRUB: Paint = leafPaint("#2f5230", LEAF_KIND.evergreen, 0.3);
const SHRUB_DARK: Paint = leafPaint("#24402a", LEAF_KIND.evergreen, 0.7);
/** Flower drifts and leafy patches: offset from the bed centre (across, along), radius, colour. */
const DRIFTS: readonly (readonly [number, number, number, string])[] = [
  [-1.6, -1.8, 0.8, RED], [1.2, -0.4, 0.9, RED], [-0.4, 1.6, 0.7, RED], [0.3, -2.2, 0.55, RED],
  [0.6, -1.7, 0.7, WHITE], [-1.5, -0.2, 0.75, WHITE],
  [-0.2, -0.5, 0.7, PINK], [-1.2, 1.5, 0.55, PINK], [1.4, -1.9, 0.55, PINK],
  [1.8, -0.3, 0.5, LEAF],
];
const BURGUNDY: Paint = leafPaint("#5a1f2c", LEAF_KIND.plant, 0.8);
const BOX: Paint = leafPaint("#3f6a3a", LEAF_KIND.evergreen, 0.5);
const PEDESTAL: Paint = { surface: "rusticated", color: "#8d8e92", kind: KIND.bare };
const PEDESTAL_TOP: Paint = { surface: "smooth", color: "#a3a4a8", kind: KIND.bare };

/** Half width and head/point offsets of the bed, in metres from its centre. */
const HALF = 3.2;
const HEAD = -3;
const POINT = 3.6;

/** The teardrop outline around (s, d): round head toward the building, point toward the field. */
function teardrop(s: number, d: number, scale: number): P2[] {
  const right: P2[] = [[0, HEAD * scale]];
  const left: P2[] = [];
  const steps = 14;
  for (let i = 1; i < steps; i++) {
    const u = (i / steps) * Math.PI;
    const width = HALF * Math.pow(Math.sin(u), 0.62) * (1.2 - 0.4 * (u / Math.PI));
    const along = (HEAD + ((POINT - HEAD) * (1 - Math.cos(u))) / 2) * scale;
    right.push([width * scale, along]);
    left.unshift([-width * scale, along]);
  }
  const pts: P2[] = [...right, [0, POINT * scale], ...left];
  return ccw(pts.map(([x, y]) => [s + x, d + y] as P2));
}

/** Its own landmark, in the Arts Building's frame, so that the building keeps its triangle budget. */
export const artsGarden: Landmark = {
  name: "arts-garden",
  replaces: ["way/21340756"],
  build(kit) {
    kit.frame("arts-garden", ARTS_AXIS);
    kit.datum = kit.ground([MID, PORTICO_FRONT + 3.6]);
    garden(kit, MID, PORTICO_FRONT);
  },
};

function garden(kit: Kit, mid: number, front: number): void {
  const [cs, cd] = [mid + 1.8, front + 13.8];
  const outline = teardrop(cs, cd, 1);
  const height = 0.5;
  const top = kit.highestGround(outline) + height;
  kit.walls(outline, "ground", top, CURB);
  kit.cap(outline, top, CURB_TOP);
  kit.floor(outline, top);

  // Naturalistic planting: a green foliage bed with irregular drifts of red, white and pink flowers,
  // no concentric or striped pattern. The bed slopes up toward the building.
  const lift = (d: number): number => 0.04 + (0.9 * (cd + POINT - d)) / (POINT - HEAD);
  const fill = (poly: P2[], paint: Paint, extra: number): void => {
    const mid: P2 = [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
    const at = (p: P2): [number, number, number] => [p[0], top + lift(p[1]) + extra, p[1]];
    poly.forEach((a, i) => kit.triangle([at(mid), at(poly[(i + 1) % poly.length]!), at(a)], [0, 1, -0.3], paint));
  };
  fill(teardrop(cs, cd, 0.93), FOLIAGE, 0);
  // Each drift is a lumpy five sided patch: the radius of every corner differs a little.
  DRIFTS.forEach(([ds, dd, r, color], i) => {
    const sides = 5;
    const lumpy = ngon(cs + ds, cd + dd, r, sides).map(([x, z], k) => {
      const noise = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      const f = 0.72 + 0.5 * (noise - Math.floor(noise));
      return [cs + ds + (x - cs - ds) * f, cd + dd + (z - cd - dd) * f] as P2;
    });
    fill(lumpy, leafPaint(color, LEAF_KIND.plant, (i * 0.618) % 1), 0.03 + i * 0.006);
  });

  // A broken ring of dark shrubs along the rim, uneven in size, with gaps where the flowers reach the curb.
  outline.forEach(([x, z], i) => {
    if (i % 5 !== 1) return;
    const [r, h] = [0.38 + 0.12 * (i % 4), 0.4 + 0.1 * (i % 3)];
    kit.dome(cs + (x - cs) * 0.9, cd + (z - cd) * 0.9, r, top - 0.2, h, i % 2 ? SHRUB : SHRUB_DARK, 5, 2);
  });
  // Larger shrubs at the head corners of the bed, and a clipped box at the point.
  for (const [ds, dd, r, h, paint] of [[-3.7, -2.9, 0.95, 0.95, BURGUNDY], [3.9, -2.7, 0.9, 0.9, BURGUNDY], [-3.3, -0.2, 0.6, 0.6, BOX]] as const) {
    kit.dome(cs + ds, cd + dd, r, top - 0.2, h, paint, 8, 2);
  }

  // The urn on its stone pedestal, on the axis of the steps.
  const [ps, pd] = [mid, cd + HEAD - 1.3];
  const box = (r: number): P2[] => rect(ps - r, ps + r, pd - r, pd + r);
  const base = kit.highestGround(box(0.95));
  kit.prism(box(0.95), "ground", base + 0.5, PEDESTAL_TOP);
  kit.prism(box(0.8), base + 0.5, base + 2.3, PEDESTAL);
  kit.prism(box(0.9), base + 2.3, base + 2.55, PEDESTAL_TOP);
  kit.floor(box(0.95), base + 0.5);
  kit.solid(box(0.8), "ground", base + 2.55);
  const urn: Paint = { surface: "smooth", color: "#9b9ca0", kind: KIND.bare };
  kit.prism(ngon(ps, pd, 0.34, 8), base + 2.55, base + 2.7, urn);
  kit.prism(ngon(ps, pd, 0.2, 8), base + 2.7, base + 2.95, urn);
  kit.dome(ps, pd, 0.46, base + 2.95, 0.55, urn, 10, 3);
  kit.prism(ngon(ps, pd, 0.5, 8), base + 3.45, base + 3.52, urn);
}
