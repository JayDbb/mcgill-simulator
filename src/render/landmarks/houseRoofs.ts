/**
 * Roof pieces shared by the FEAT-215 Commons houses (Reid-Wilson, Forget, Alice Graham, Duggan): a gabled dormer that
 * stands on a mansard slope, drawn as flat faces only (11 triangles, no hidden faces), and a front gable over a
 * wall. Heights are above the datum; `in` below is how far the slope lies inside the wall line.
 */
import { onWall, type At, type Kit, type Paint, type Wall } from "./kit.ts";

export interface MansardSlope {
  /** Eave (foot of the slope) height. */
  eave: number;
  /** How far the top of the slope is set back from the wall line. */
  inset: number;
  /** Height of the slope. */
  rise: number;
}

/** Set-back of the mansard slope from the wall line at height y. */
export const slopeIn = (m: MansardSlope, y: number): number => (m.inset * (y - m.eave)) / m.rise;

/**
 * A gabled dormer centred at `u` on `wall`, its foot where the slope is, `height` tall to the eave of its own roof
 * plus a gable of `gable` metres. The face is `trim` stone with one lit/unlit pane, cheeks and roof are `roof`.
 */
export function mansardDormer(
  kit: Kit, wall: Wall, m: MansardSlope, u: number, width: number, foot: number, height: number, gable: number,
  trim: Paint, roof: Paint, windowSpec: { lit: number; frame: string },
): void {
  const y0 = m.eave + foot;
  const y1 = y0 + height;
  const ya = y1 + gable;
  const inF = slopeIn(m, y0);
  const u0 = u - width / 2;
  const u1 = u + width / 2;
  const at = (uu: number, y: number, inward: number): At => {
    const [s, d] = onWall(wall, uu, -inward);
    return [s, y, d];
  };
  const out: At = [wall.out[0], 0.2, wall.out[1]];
  kit.quad([at(u0, y0, inF), at(u1, y0, inF), at(u1, y1, inF), at(u0, y1, inF)], out, trim);
  kit.triangle([at(u0, y1, inF), at(u1, y1, inF), at(u, ya, inF)], out, trim);
  const shifted: Wall = { ...wall, origin: onWall(wall, 0, -inF - 0.09) };
  kit.window(shifted, u, y0 + 0.35, y1 - 0.3, width * 0.5, { lit: windowSpec.lit, frame: windowSpec.frame, surround: null });
  // Cheeks (the slope meets the dormer wall at the foot, so each is a triangle) and the two roof planes.
  const back1 = slopeIn(m, y1);
  const backA = slopeIn(m, ya);
  for (const [uu, side] of [[u0, -1], [u1, 1]] as const) {
    const along: At = [wall.along[0] * side, 0.2, wall.along[1] * side];
    kit.triangle([at(uu, y0, inF), at(uu, y1, inF), at(uu, y1, back1)], along, roof);
    kit.quad([at(uu, y1, inF), at(u, ya, inF), at(u, ya, backA), at(uu, y1, back1)], [along[0], 1, along[2]], roof);
  }
}

/** A front gable: the tympanum and the two raking roof planes dropping back to the wall's own roof line. */
export function frontGable(
  kit: Kit, wall: Wall, u0: number, u1: number, y: number, rise: number, depth: number, tympanum: Paint, roof: Paint,
): void {
  const mid = (u0 + u1) / 2;
  const at = (uu: number, yy: number, o: number): At => {
    const [s, d] = onWall(wall, uu, o);
    return [s, yy, d];
  };
  const out: At = [wall.out[0], 0.2, wall.out[1]];
  kit.triangle([at(u0, y, 0), at(u1, y, 0), at(mid, y + rise, 0)], out, tympanum);
  for (const [uu, side] of [[u0, -1], [u1, 1]] as const) {
    const al: At = [wall.along[0] * side, 1, wall.along[1] * side];
    kit.quad([at(uu, y, 0), at(mid, y + rise, 0), at(mid, y + rise, -depth), at(uu, y, -depth)], al, roof);
  }
}
