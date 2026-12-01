/**
 * Which parts of the smoke test run in which shard. Pure data and no browser, so a unit test can
 * prove the shards together cover every section exactly once. `SMOKE_SHARD=2/3` selects shard 2 of 3;
 * without it, the whole suite runs in one process as before.
 */

/** Every section of tools/smoke.ts, in the order a full run takes them, with its cost in seconds, measured headless on a busy 24-core machine (so, only roughly). */
export const SMOKE_SECTIONS = [
  { name: "route", weight: 420 },
  { name: "pixel", weight: 130 },
  { name: "pages", weight: 40 },
  { name: "avatar", weight: 60 },
  { name: "landmarksA", weight: 500 },
  { name: "landmarksB", weight: 530 },
  { name: "weather", weight: 190 },
] as const;

export type SectionName = (typeof SMOKE_SECTIONS)[number]["name"];

/** "2/3" gives {index: 2, count: 3}; undefined or empty means the whole suite; anything else throws. */
export function parseShard(spec: string | undefined): { index: number; count: number } {
  if (spec === undefined || spec.trim() === "") return { index: 1, count: 1 };
  const match = /^(\d+)\/(\d+)$/.exec(spec.trim());
  const index = Number(match?.[1]);
  const count = Number(match?.[2]);
  if (!match || count < 1 || index < 1 || index > count) {
    throw new Error(`SMOKE_SHARD must look like "2/3" with 1 <= index <= count, got "${spec}"`);
  }
  return { index, count };
}

/**
 * The sections of one shard, in full-run order. Sections go to the shard with the least weight so
 * far, heaviest first (ties to the lower shard), so the split is the same on every machine. With one
 * shard, or more shards than sections, every section still runs exactly once overall.
 */
export function sectionsOf(spec: string | undefined): SectionName[] {
  const { index, count } = parseShard(spec);
  const loads = new Array<number>(count).fill(0);
  const owner = new Map<SectionName, number>();
  for (const { name, weight } of [...SMOKE_SECTIONS].sort((a, b) => b.weight - a.weight)) {
    let lightest = 0;
    for (let i = 1; i < count; i++) if (loads[i]! < loads[lightest]!) lightest = i;
    loads[lightest]! += weight;
    owner.set(name, lightest + 1);
  }
  return SMOKE_SECTIONS.map((s) => s.name).filter((name) => owner.get(name) === index);
}
