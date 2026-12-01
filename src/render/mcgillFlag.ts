/**
 * The flag on the Arts Building's flagpole: the single switch and everything the flag looks like.
 *
 * Owner decision of 2026-12-01 (.tasktree/details/decisions/mcgill-flag.md): this one flag is allowed.
 * It is the owner's own decision and is NOT permission from McGill, whose visual identity guide asks
 * for authorisation. To remove the flag, set `SHOW_MCGILL_FLAG` to false: the layer adds no mesh and the
 * halyard and finial on the pole are not built.
 *
 * The emblem is an original simplification made for this game, not McGill's artwork: a white banner
 * with a red chief whose lower edge zigzags (standing in for the dancetty line of the arms) over a row
 * of three red martlets, each a few pixels of bird. It leaves out the open book, the crowns and the
 * motto. Colours follow the public description: red and white.
 */
export const SHOW_MCGILL_FLAG = true;

/** Cloth size in metres and the grid it is drawn on. */
export const FLAG = { width: 2.24, height: 1.4, segmentsX: 16, segmentsY: 4 } as const;

/** Red close to McGill's printed red (PMS 485), and white. */
export const FLAG_COLORS = { red: [218, 41, 28], white: [244, 244, 240] } as const;

/** The emblem texture: 40 by 25 texels. */
export const EMBLEM = { width: 40, height: 25 } as const;

const MARTLET = ["##..#..##", ".#######.", "..#####..", "...###...", "....#...."];

/** RGBA texels, bottom row first (the order a texture reads them). */
export function emblemPixels(): Uint8Array {
  const { width, height } = EMBLEM;
  const out = new Uint8Array(width * height * 4);
  const put = (x: number, y: number, [r, g, b]: readonly number[]): void => {
    out.set([r!, g!, b!, 255], ((height - 1 - y) * width + x) * 4);
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) put(x, y, FLAG_COLORS.white);
  // The chief: red, its lower edge a zigzag of teeth two texels deep.
  for (let x = 0; x < width; x++) {
    const phase = x % 8;
    const tooth = phase < 4 ? phase : 8 - phase;
    for (let y = 0; y < 5 + Math.round(tooth / 2); y++) put(x, y, FLAG_COLORS.red);
  }
  for (const centre of [8, 20, 32]) {
    MARTLET.forEach((row, j) => [...row].forEach((c, i) => c === "#" && put(centre - 4 + i, 12 + j, FLAG_COLORS.red)));
  }
  return out;
}

/** How far the wind lifts the cloth, 0 hanging and 1 flying: calm and wet weather hang it, a gale flies it. */
export function flagLift(wind: number, wet: number): number {
  const t = Math.min(1, Math.max(0, (wind - 0.7) / 0.7));
  return t * t * (3 - 2 * t) * (1 - 0.85 * wet);
}
