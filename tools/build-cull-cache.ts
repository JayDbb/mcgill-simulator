/**
 * PERF-505: runs the landmarks' face culling (`src/render/landmarks/flush.ts`) once, at build time, and
 * writes the removed ranges to `public/data/cull-cache.json` (not committed: `npm run build` makes it).
 * The browser takes a landmark's ranges from it when the landmark's inputs hash to the same key, and
 * culls at runtime otherwise (`cullCache.ts`). The file is deterministic: sorted keys, no times.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { loadRealWorld } from "../tests/helpers.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import { recordCulls, type CullCache } from "../src/render/landmarks/cullCache.ts";

export const CULL_CACHE_FILE = "public/data/cull-cache.json";

const world = await loadRealWorld();
const cache: CullCache = {};
recordCulls(cache);
buildLandmarks(world).geometry.dispose();
recordCulls(null);
const sorted = Object.fromEntries(Object.keys(cache).sort().map((key) => [key, cache[key]!]));
mkdirSync("public/data", { recursive: true });
const text = JSON.stringify(sorted);
writeFileSync(CULL_CACHE_FILE, text);
console.log(`cull cache: ${Object.keys(sorted).length} landmarks, ${(text.length / 1000).toFixed(0)} kB -> ${CULL_CACHE_FILE}`);
