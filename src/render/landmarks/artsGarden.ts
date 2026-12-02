/**
 * The planted island in front of the Arts Building steps: a teardrop bed of red and white
 * flowers in a low rough-stone curb, burgundy and box shrubs at its ends, and a stone urn on its
 * pedestal on the axis of the steps. The bed is deliberately a plain striped teardrop: the
 * project shows no crest, shield or logo on the campus (AGENT.md, docs/art-direction.md).
 *
 * Place: the grass island between the two drive arms already exists in the ground layer; the
 * bed is centred on its wide end, found by eye from a top-down render, so its position and size
 * are approximations. Flower surfaces keep the default roof kind so the winter snow layer
 * covers them, as a real bed lies under snow; the stone stays bare.
 */
import { KIND } from "../facades/geometry.ts";
import { ARTS_AXIS, MID, PORTICO_FRONT } from "./arts.ts";
import { ccw, ngon, rect, type Kit, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

const CURB: Paint = { surface: "rusticated", color: "#b9b7b0", kind: KIND.bare };
const CURB_TOP: Paint = { surface: "smooth", color: "#c9c6bd", kind: KIND.bare };
const RED: Paint = { surface: "smooth", color: "#e0262f" };
const WHITE: Paint = { surface: "smooth", color: "#ffffff" };
const BURGUNDY: Paint = { surface: "smooth", color: "#5a1f2c", kind: KIND.bare };
const BOX: Paint = { surface: "smooth", color: "#3f6a3a", kind: KIND.bare };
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
    goalpost(kit);
  },
};

/**
 * The white football goalpost seen on the Lower Field lawn (OSM way/19912775, which draws the
 * grass) in the summer photograph of the Redpath Museum. It lives in this landmark because every
 * landmark needs collision, and this one has none: the posts are thin and walkable through.
 * Approximated: its place (inside the lawn, off the paths), its orientation (crossbar roughly
 * along the Museum front) and proportions (5.6 m between uprights, crossbar at 3 m, tall uprights).
 */
export const GOALPOST: P2 = [-52, -31];

function goalpost(kit: Kit): void {
  const [s, d] = kit.toFrame(GOALPOST);
  const g = kit.ground([s, d]);
  const half = 2.8;
  const t = 0.1;
  const white: Paint = { surface: "smooth", color: "#f1f1ec", kind: KIND.bare };
  const box = (s0: number, s1: number, d0: number, d1: number, y0: number, y1: number): void =>
    kit.box(s0, s1, d0, d1, g + y0, g + y1, white);
  for (const side of [-1, 1]) {
    box(s + side * half - t, s + side * half + t, d - t, d + t, 3, 9);
    box(s + side * half - t, s + side * half + t, d - t, d + t, 0, 3);
    box(s + side * half - t, s + side * half + t, d - 1.5, d, 0, 0.14);
  }
  box(s - half, s + half, d - t, d + t, 2.93, 3.07);
  box(s - half, s + half, d - 1.5 - t, d - 1.5 + t, 0, 0.14);
}

function garden(kit: Kit, mid: number, front: number): void {
  const [cs, cd] = [mid + 1.8, front + 13.8];
  const outline = teardrop(cs, cd, 1);
  const height = 0.5;
  const top = kit.highestGround(outline) + height;
  kit.walls(outline, "ground", top, CURB);
  kit.cap(outline, top, CURB_TOP);
  kit.floor(outline, top);

  // The flowers fill the rim and slope up toward the building, so the stripes face the field.
  const lift = (d: number): number => 0.04 + (0.9 * (cd + POINT - d)) / (POINT - HEAD);
  const fill = (poly: P2[], paint: Paint, extra: number): void => {
    const mid: P2 = [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
    const at = (p: P2): [number, number, number] => [p[0], top + lift(p[1]) + extra, p[1]];
    poly.forEach((a, i) => kit.triangle([at(mid), at(poly[(i + 1) % poly.length]!), at(a)], [0, 1, -0.3], paint));
  };
  fill(teardrop(cs, cd, 0.9), RED, 0);
  fill(teardrop(cs, cd, 0.74), WHITE, 0.03);
  // Red clumps scattered in the white, in two rows across the bed.
  for (const [ds, dd] of [[-1.5, -1.3], [0, -1.6], [1.5, -1.3], [-0.9, 0.5], [0.9, 0.5], [0, 2.3]] as const) {
    fill(ngon(cs + ds, cd + dd, 0.55, 6), RED, 0.06);
  }

  // Shrubs at the head corners of the bed, and a clipped box at the point.
  for (const [ds, dd, r, h, paint] of [[-3.7, -2.9, 0.95, 0.95, BURGUNDY], [3.9, -2.7, 0.9, 0.9, BURGUNDY], [-3.3, -0.2, 0.6, 0.6, BOX]] as const) {
    kit.dome(cs + ds, cd + dd, r, top - 0.2, h, paint, 10, 3);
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
