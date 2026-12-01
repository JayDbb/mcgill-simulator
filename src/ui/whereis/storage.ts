/** The best score and the options, in localStorage only. Every read and write is guarded: the game works with storage blocked. */
const KEY = "mcgill.whereis.v1";

export interface Saved {
  best: number;
  games: number;
  textOnly: boolean;
}

const empty = (): Saved => ({ best: 0, games: 0, textOnly: false });
const count = (value: unknown, max: number): number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max ? Math.round(value) : 0;

export function parseSaved(raw: string | null): Saved {
  if (!raw) return empty();
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return empty();
    const record = value as Record<string, unknown>;
    return { best: count(record.best, 1e6), games: count(record.games, 1e6), textOnly: record.textOnly === true };
  } catch {
    return empty();
  }
}

function defaultStore(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadSaved(store: Storage | undefined = defaultStore()): Saved {
  try {
    return parseSaved(store?.getItem(KEY) ?? null);
  } catch {
    return empty();
  }
}

export function saveSaved(saved: Saved, store: Storage | undefined = defaultStore()): void {
  try {
    store?.setItem(KEY, JSON.stringify(saved));
  } catch {
    // The score still shows for this session.
  }
}
