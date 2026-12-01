/** The passport lives only in this browser's localStorage. Nothing here touches the network. */
export const STORAGE_KEY = "mcgill.passport.v1";
export const SCHEMA_VERSION = 1;
const MAX_ENTRIES = 5000;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type StorageGetter = () => StorageLike | null;

/** Even reading `localStorage` can throw (blocked site data), so it is reached through a getter. */
const browserStorage: StorageGetter = () => globalThis.localStorage ?? null;

/** Visited place keys from stored text; anything corrupt, of another shape or of another version gives nothing. */
export function parseVisited(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null || Array.isArray(data)) return [];
    const record = data as { v?: unknown; visited?: unknown };
    if (record.v !== SCHEMA_VERSION || !Array.isArray(record.visited)) return [];
    const out = new Set<string>();
    for (const item of record.visited) {
      if (typeof item === "string" && item.length > 0 && item.length < 300) out.add(item);
      if (out.size >= MAX_ENTRIES) break;
    }
    return [...out];
  } catch {
    return [];
  }
}

export function loadVisited(getStorage: StorageGetter = browserStorage): string[] {
  try {
    return parseVisited(getStorage()?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return [];
  }
}

/** Returns false when it could not be saved; the session still works from memory. */
export function saveVisited(visited: readonly string[], getStorage: StorageGetter = browserStorage): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, JSON.stringify({ v: SCHEMA_VERSION, visited }));
    return true;
  } catch {
    return false;
  }
}

export function clearVisited(getStorage: StorageGetter = browserStorage): void {
  try {
    getStorage()?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored that we can remove.
  }
}
