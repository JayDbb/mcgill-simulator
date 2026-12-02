/** Pure helpers of the route report: windows of frames, and whether a measured quantity keeps growing. */

export interface Sample {
  /** Seconds from the start of the run. */
  t: number;
  value: number;
}

export interface Trend {
  /** Least-squares slope in value units per minute. */
  perMinute: number;
  /** Last value minus first, after the leading samples are dropped. */
  rise: number;
  leaking: boolean;
}

/**
 * Growth of a series that should be flat once the game has warmed up. It is flagged when the
 * least-squares slope is at least `perMinute` AND the series ends at least `rise` above where it
 * began, so that noise on a flat line and one step up that then holds are both let through. The
 * first `settle` samples (the warm-up) are left out. The thresholds are chosen by the caller.
 */
export function trend(samples: readonly Sample[], limits: { perMinute: number; rise: number; settle?: number }): Trend {
  const used = samples.slice(limits.settle ?? 0);
  if (used.length < 4) throw new Error("A trend needs at least four samples after the warm-up");
  const n = used.length;
  const meanT = used.reduce((s, p) => s + p.t, 0) / n;
  const meanV = used.reduce((s, p) => s + p.value, 0) / n;
  let top = 0;
  let bottom = 0;
  for (const p of used) {
    top += (p.t - meanT) * (p.value - meanV);
    bottom += (p.t - meanT) ** 2;
  }
  const perMinute = bottom ? (top / bottom) * 60 : 0;
  const rise = used[n - 1]!.value - used[0]!.value;
  return { perMinute, rise, leaking: perMinute >= limits.perMinute && rise >= limits.rise };
}

/** Groups `values` by the window of the matching `times` (ms), for `count` windows of `size` ms. */
export function windows<T>(times: readonly number[], values: readonly T[], size: number, count: number): T[][] {
  const grouped: T[][] = Array.from({ length: count }, () => []);
  times.forEach((t, i) => {
    const w = Math.floor(t / size);
    if (w >= 0 && w < count) grouped[w]!.push(values[i]!);
  });
  return grouped;
}
