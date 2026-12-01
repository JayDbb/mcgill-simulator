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
