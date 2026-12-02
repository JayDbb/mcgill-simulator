export type Stage = "fetch" | "decode" | "terrain" | "buildings" | "chunks" | "warm-up" | "first-frame";

export function startStage(stage: Stage): () => void {
  performance.mark(`${stage}:start`);
  return () => {
    performance.mark(`${stage}:end`);
    performance.measure(stage, `${stage}:start`, `${stage}:end`);
  };
}

export function stageDurations(): Record<string, number> {
  return Object.fromEntries(performance.getEntriesByType("measure").map((m) => [m.name, m.duration]));
}

/** A named span for any step (`lm:arts`, `cull:arts`): a performance measure, for `tools/perf-steps.ts`. Returns the end. */
export function span(name: string): () => void {
  const from = performance.now();
  return () => {
    performance.measure(name, { start: from, end: performance.now() });
  };
}
