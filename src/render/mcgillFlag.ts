/**
 * The flag on the Arts Building's flagpole: the single switch and everything the flag looks like.
 *
 * Owner decision of 2026-12-01 (.tasktree/details/decisions/mcgill-flag.md): this one flag is allowed.
 * It is the owner's own decision and is NOT permission from McGill, whose visual identity guide asks
 * for authorisation. To remove the flag, set `SHOW_MCGILL_FLAG` to false: the layer adds no mesh and the
 * halyard and finial on the pole are not built.
 *
 * The design is an original simplification made for this game, not McGill's artwork, drawn from the
 * owner's reference photograph (described in the decision file; the photo is not stored): an
 * off-white cloth about 1.6:1 fly to hoist, a red chief whose lower edge is a white zigzag (the
 * dancetty line of the arms) with a tiny crown mark near the hoist, over three red martlets, two
 * above one. It leaves out the open book, the second crown and the motto.
 */
export const SHOW_MCGILL_FLAG = true;

/** Cloth size in metres (fly by hoist, 1.6:1) and the grid it is drawn on. */
export const FLAG = { width: 2.8, height: 1.75, segmentsX: 20, segmentsY: 4 } as const;

/** Red close to McGill's printed red (PMS 485), and an off-white field. */
export const FLAG_COLORS = { red: [218, 41, 28], white: [252, 250, 244] } as const;

/** The emblem texture: 128 by 80 texels, the same 1.6:1 as the cloth, about 2 cm a texel. */
export const EMBLEM = { width: 128, height: 80 } as const;

/** A martlet in profile facing the hoist: head and beak left, wings swept up, forked tail down right. */
const MARTLET = [
  "..........##.......#",
  ".........####.....##",
  "........######...###",
  "...##...#######.####",
  "..####..###########.",
  "#######.###########.",
  ".##################.",
  "..#################.",
  "...###############..",
  ".....#############..",
  "......###########...",
  ".......#####..###...",
  "........###....###..",
  "........#.#.....##..",
  ".......##.#......##.",
];
/** A five-point crown: five pointed spikes over a band with three jewels left as red gaps. */
const CROWN = [
  "..#....#....#....#....#..",
  ".###..###..###..###..###.",
  ".###..###..###..###..###.",
  "#########################",
  "#########################",
  "####.#######.#######.####",
  "#########################",
  "#########################",
  ".#######################.",
];
/** Top-left texel (from the top) of each martlet: two over one. */
export const MARTLET_AT: readonly (readonly [number, number])[] = [[20, 40], [88, 40], [54, 60]];
/** Top-left texel of the crown, on the chief near the hoist. */
export const CROWN_AT = [6, 3] as const;
/** Rows of the chief above its zigzag edge, and the depth of the zigzag teeth (period 32 texels). */
export const CHIEF = { base: 19, tooth: 11, period: 32 } as const;

/** RGBA texels, bottom row first (the order a texture reads them). */
export function emblemPixels(): Uint8Array {
  const { width, height } = EMBLEM;
  const out = new Uint8Array(width * height * 4);
  const put = (x: number, y: number, [r, g, b]: readonly number[]): void => {
    out.set([r!, g!, b!, 255], ((height - 1 - y) * width + x) * 4);
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) put(x, y, FLAG_COLORS.white);
  // The chief: red, its lower edge a zigzag of teeth.
  for (let x = 0; x < width; x++) {
    const phase = x % CHIEF.period;
    const tooth = (Math.min(phase, CHIEF.period - phase) * CHIEF.tooth) / (CHIEF.period / 2);
    for (let y = 0; y < Math.round(CHIEF.base + tooth); y++) put(x, y, FLAG_COLORS.red);
  }
  const stamp = (shape: readonly string[], [x0, y0]: readonly [number, number], color: readonly number[]): void =>
    shape.forEach((row, j) => [...row].forEach((c, i) => c === "#" && put(x0 + i, y0 + j, color)));
  stamp(CROWN, CROWN_AT, FLAG_COLORS.white);
  for (const at of MARTLET_AT) stamp(MARTLET, at, FLAG_COLORS.red);
  return out;
}

/** How far the wind lifts the cloth, 0 hanging and 1 flying: calm and wet weather hang it, a gale flies it. */
export function flagLift(wind: number, wet: number): number {
  const t = Math.min(1, Math.max(0, (wind - 0.7) / 0.7));
  return t * t * (3 - 2 * t) * (1 - 0.85 * wet);
}
