/**
 * How restless a picture is over consecutive frames of a very slow camera move (ART-102.2).
 *
 * The move is a small fraction of an art pixel per frame. An edge that crosses a screen pixel then
 * changes it once and leaves it changed. A pixel that changes and changes straight back is showing
 * something thinner than the move can explain: crawling or sparkling detail, which is shimmer.
 */

/** A brightness step, out of 255, that is plainly visible. */
export const VISIBLE = 16;
/** A change back within this many frames counts as a flicker. */
export const WITHIN = 3;

export interface Shimmer {
  /** Mean brightness change per pixel from one frame to the next, out of 255. */
  meanChange: number;
  /** Share of pixels, in percent, whose brightness steps visibly between two frames. */
  changing: number;
  /** Share of pixels per frame, in percent, that make a visible step and then undo it. */
  flickering: number;
}

export function shimmer(frames: readonly Float32Array[]): Shimmer {
  if (frames.length < WITHIN + 2) throw new Error(`At least ${WITHIN + 2} frames are needed`);
  const size = frames[0]!.length;
  let sum = 0;
  let changing = 0;
  let flickering = 0;
  let steps = 0;
  let judged = 0;
  for (let t = 1; t < frames.length; t++) {
    const previous = frames[t - 1]!;
    const current = frames[t]!;
    // The last frames have too little after them to say whether a step is undone.
    const followed = t + WITHIN < frames.length;
    for (let i = 0; i < size; i++) {
      const step = current[i]! - previous[i]!;
      const strength = Math.abs(step);
      sum += strength;
      if (strength <= VISIBLE) continue;
      changing++;
      if (!followed) continue;
      for (let later = t + 1; later <= t + WITHIN; later++) {
        const back = frames[later]![i]! - frames[later - 1]![i]!;
        if (back * step < 0 && Math.abs(back) > VISIBLE) {
          flickering++;
          break;
        }
      }
    }
    steps++;
    if (followed) judged++;
  }
  const percent = (count: number, over: number): number => Math.round((count / (over * size)) * 1e5) / 1e3;
  return {
    meanChange: Math.round((sum / (steps * size)) * 1000) / 1000,
    changing: percent(changing, steps),
    flickering: percent(flickering, judged),
  };
}
