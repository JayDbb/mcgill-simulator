/**
 * The planted island in front of the Arts Building steps: a shield-shaped bed of red and white
 * flowers (the McGill crest) in a low rough-stone curb, burgundy and box shrubs at its ends, and
 * the stone urn on its pedestal at the head of the steps' axis.
 *
 * Place: the grass island between the two drive arms already exists in the ground layer; the
 * bed is centred on its wide end, found by eye from a top-down render, so its position and size
 * are approximations. The red-and-white pattern is a simplified crest (field, chief and three
 * martlet blobs), no lettering. Flower surfaces keep the default roof kind so the winter snow
 * layer covers them, as a real bed lies under snow; the stone stays bare.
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

/** Half width and head/point offsets of the shield, in metres from its centre. */
const HALF = 3.2;
const HEAD = -3;
const POINT = 3.6;

/** The shield outline around (s, d): flat head toward the building, point toward the field. */
function shield(s: number, d: number, scale: number, headClamp = Infinity): P2[] {
  const pts: P2[] = [];
  const steps = 8;
  // Right side from the head corner down to the point, then the left side back up.
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2);
    pts.push([HALF * Math.cos(a) * scale, (HEAD + (POINT - HEAD) * Math.sin(a)) * scale]);
  }
  for (let i = steps - 1; i >= 0; i--) {
    const a = (i / steps) * (Math.PI / 2);
    pts.push([-HALF * Math.cos(a) * scale, (HEAD + (POINT - HEAD) * Math.sin(a)) * scale]);
  }
  return ccw(pts.map(([x, y]) => [s + x, d + Math.min(y, headClamp * scale)] as P2));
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
  const outline = shield(cs, cd, 1);
  const height = 0.5;
  const top = kit.highestGround(outline) + height;
  kit.walls(outline, "ground", top, CURB);
  kit.cap(outline, top, CURB_TOP);
  kit.floor(outline, top);

  // The flowers fill the rim and slope up toward the building, so the pattern faces the field:
  // white ground, the red field, a white chief and three white martlets.
  const lift = (d: number): number => 0.04 + (0.9 * (cd + POINT - d)) / (POINT - HEAD);
  const fill = (poly: P2[], paint: Paint, extra: number): void => {
    const mid: P2 = [poly.reduce((a, p) => a + p[0], 0) / poly.length, poly.reduce((a, p) => a + p[1], 0) / poly.length];
    const at = (p: P2): [number, number, number] => [p[0], top + lift(p[1]) + extra, p[1]];
    poly.forEach((a, i) => kit.triangle([at(mid), at(poly[(i + 1) % poly.length]!), at(a)], [0, 1, -0.3], paint));
  };
  fill(shield(cs, cd, 0.86), WHITE, 0);
  fill(shield(cs, cd, 0.7), RED, 0.03);
  fill(shield(cs, cd, 0.7, -1.35), WHITE, 0.06);
  for (const [ds, dd] of [[-1.3, 0.1], [1.3, 0.1], [0, 1.8]] as const) fill(ngon(cs + ds, cd + dd, 0.42, 6), WHITE, 0.06);

  // Shrubs at the head corners of the bed, and a clipped box at the point.
  for (const [ds, dd, r, h, paint] of [[-3.7, -2.9, 0.95, 0.95, BURGUNDY], [3.9, -2.7, 0.9, 0.9, BURGUNDY], [-3.3, -0.2, 0.6, 0.6, BOX]] as const) {
    kit.dome(cs + ds, cd + dd, r, top - 0.2, h, paint, 10, 3);
  }

  // The urn on its stone pedestal, on the axis of the steps.
  const [ps, pd] = [mid, cd + HEAD - 1.3];
  const base = kit.highestGround(rect(ps - 0.7, ps + 0.7, pd - 0.7, pd + 0.7));
  const plinth = rect(ps - 0.7, ps + 0.7, pd - 0.7, pd + 0.7);
  kit.prism(plinth, "ground", base + 0.5, PEDESTAL_TOP);
  const shaft = rect(ps - 0.52, ps + 0.52, pd - 0.52, pd + 0.52);
  kit.prism(shaft, base + 0.5, base + 2.3, PEDESTAL);
  kit.prism(rect(ps - 0.68, ps + 0.68, pd - 0.68, pd + 0.68), base + 2.3, base + 2.55, PEDESTAL_TOP);
  kit.solid(plinth, "ground", base + 2.55);
  const urn: Paint = { surface: "smooth", color: "#9b9ca0", kind: KIND.bare };
  kit.prism(ngon(ps, pd, 0.34, 8), base + 2.55, base + 2.7, urn);
  kit.prism(ngon(ps, pd, 0.2, 8), base + 2.7, base + 2.95, urn);
  kit.dome(ps, pd, 0.46, base + 2.95, 0.55, urn, 10, 3);
  kit.prism(ngon(ps, pd, 0.5, 8), base + 3.45, base + 3.52, urn);
}
