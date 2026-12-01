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

/**
 * Pixels of the first frame that sit on an edge: a neighbour to the right or below differs by more
 * than `threshold` out of 255. Windows, twigs, lamps, roof lines and the treeline are all edges, so
 * scoring only these pixels says how much edges swim without the flat sky and walls diluting it.
 */
export function edgeMask(luma: Float32Array, width: number, threshold = 24): Uint8Array {
  const mask = new Uint8Array(luma.length);
  const height = luma.length / width;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const right = x + 1 < width ? Math.abs(luma[i]! - luma[i + 1]!) : 0;
      const below = y + 1 < height ? Math.abs(luma[i]! - luma[i + width]!) : 0;
      if (right > threshold || below > threshold) {
        mask[i] = 1;
        if (x + 1 < width && right > threshold) mask[i + 1] = 1;
        if (y + 1 < height && below > threshold) mask[i + width] = 1;
      }
    }
  }
  return mask;
}

/** Pixels that flickered at least once, as 0/1 per pixel, for drawing where the shimmer is. */
export function flickerMap(frames: readonly Float32Array[]): Uint16Array {
  const map = new Uint16Array(frames[0]!.length);
  scan(frames, undefined, (i) => void map[i]!++);
  return map;
}

/** Calls `onFlicker(pixel)` for every visible step that is undone within WITHIN frames. */
function scan(frames: readonly Float32Array[], mask: Uint8Array | undefined, onFlicker: (i: number) => void): void {
  const size = frames[0]!.length;
  for (let t = 1; t + WITHIN < frames.length; t++) {
    for (let i = 0; i < size; i++) {
      if (mask && !mask[i]) continue;
      const step = frames[t]![i]! - frames[t - 1]![i]!;
      if (Math.abs(step) <= VISIBLE) continue;
      for (let later = t + 1; later <= t + WITHIN; later++) {
        const back = frames[later]![i]! - frames[later - 1]![i]!;
        if (back * step < 0 && Math.abs(back) > VISIBLE) {
          onFlicker(i);
          break;
        }
      }
    }
  }
}

/** With a mask, only the pixels it marks are scored, and the shares are of those pixels. */
export function shimmer(frames: readonly Float32Array[], mask?: Uint8Array): Shimmer {
  if (frames.length < WITHIN + 2) throw new Error(`At least ${WITHIN + 2} frames are needed`);
  const size = frames[0]!.length;
  let counted = size;
  if (mask) {
    counted = 0;
    for (let i = 0; i < size; i++) counted += mask[i]!;
    if (counted === 0) return { meanChange: 0, changing: 0, flickering: 0 };
  }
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
      if (mask && !mask[i]) continue;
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
  const percent = (count: number, over: number): number => Math.round((count / (over * counted)) * 1e5) / 1e3;
  return {
    meanChange: Math.round((sum / (steps * counted)) * 1000) / 1000,
    changing: percent(changing, steps),
    flickering: percent(flickering, judged),
  };
}
