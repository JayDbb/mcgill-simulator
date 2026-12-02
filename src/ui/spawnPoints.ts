import { PLAY_SPAWN } from "./spawn.ts";

/** One curated place to appear. `yaw` is the facing (same convention as `PLAY_SPAWN.facing`). */
export interface SpawnPoint {
  id: string;
  label: string;
  x: number;
  z: number;
  yaw: number;
  /** Relative chance of being picked. */
  weight: number;
}

/** Share of picks that land near the McCall MacBain House; the rest is spread over the other places. */
const MCCALL_SHARE = 0.4;
const near = (id: string, label: string, x: number, z: number, yaw: number, weight: number): SpawnPoint => ({ id, label, x, z, yaw, weight });
const MCCALL_IDS = ["mccall-sherbrooke", "mccall-college", "mccall-door"];

const RAW: Omit<SpawnPoint, "weight">[] = [
  { id: "mccall-sherbrooke", label: "McCall MacBain House, Sherbrooke side", x: 91, z: -6, yaw: -2.52 },
  { id: "mccall-college", label: "McCall MacBain House, McGill College side", x: 80, z: 14, yaw: 0.43 },
  { id: "mccall-door", label: "McCall MacBain House door", x: 93, z: 7, yaw: -0.86 },
  { id: "lower-field", label: "Lower Field", x: 1, z: 0, yaw: -0.79 },
  { id: "lower-field-east", label: "Lower Field, east edge", x: 25, z: -15, yaw: -0.91 },
  { id: "arts-lawn", label: "Arts Building lawn", x: -140, z: -140, yaw: -0.81 },
  { id: "quad", label: "The Quad", x: -135, z: -114, yaw: -0.55 },
  { id: "redpath-plaza", label: "Redpath Library plaza", x: -99, z: 4, yaw: 2.81 },
  { id: "burnside", label: "In front of Burnside Hall", x: 44, z: -80, yaw: 0 },
  { id: "roddick", label: "Inside the Roddick Gates", x: 35, z: -18, yaw: 1.87 },
  { id: "leacock", label: "Leacock Building", x: -201, z: -56, yaw: 0.11 },
  { id: "redpath-museum", label: "Redpath Museum", x: -161, z: -55, yaw: 0 },
  { id: "macdonald-harrington", label: "Macdonald-Harrington Building", x: -23, z: -148, yaw: -0.04 },
  { id: "redpath-hall", label: "Redpath Hall", x: -142, z: 14, yaw: 0.06 },
];

const mccallCount = RAW.filter((p) => MCCALL_IDS.includes(p.id)).length;
export const SPAWN_POINTS: readonly SpawnPoint[] = RAW.map((p) =>
  near(p.id, p.label, p.x, p.z, p.yaw, MCCALL_IDS.includes(p.id) ? MCCALL_SHARE / mccallCount : (1 - MCCALL_SHARE) / (RAW.length - mccallCount)));

/** A small seedable generator (mulberry32) for tests and `?spawnseed=`. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Weighted pick that never repeats `lastId` (when there is anything else to pick). */
export function pickSpawn(random: () => number, lastId: string | null = null): SpawnPoint {
  const pool = SPAWN_POINTS.filter((p) => p.id !== lastId);
  const total = pool.reduce((sum, p) => sum + p.weight, 0);
  let roll = random() * total;
  for (const p of pool) {
    roll -= p.weight;
    if (roll < 0) return p;
  }
  return pool[pool.length - 1]!;
}

export interface Start {
  id: string;
  x: number;
  z: number;
  facing: number;
}

const LAST_KEY = "mcgill.lastSpawn";
const FIXED: Start = { id: "fixed", x: PLAY_SPAWN.x, z: PLAY_SPAWN.z, facing: PLAY_SPAWN.facing };

export interface StartEnv {
  query: URLSearchParams;
  webdriver: boolean;
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  random?: () => number;
}

/**
 * Where a visit starts. Automation (`navigator.webdriver`), `?spawn=fixed`, a `?pose=` view and a shared link
 * (`?at=`) keep the old fixed spawn; `?spawn=<id>` picks one place; otherwise a random curated place that is
 * not the one used last time (`?spawnseed=<n>` makes the choice repeatable).
 */
export function chooseStart(env: StartEnv): Start {
  const { query } = env;
  const asked = query.get("spawn");
  if (asked === "fixed" || env.webdriver || query.has("at") || query.has("pose")) return FIXED;
  let chosen = SPAWN_POINTS.find((p) => p.id === asked);
  if (!chosen) {
    let last: string | null = null;
    try { last = env.storage?.getItem(LAST_KEY) ?? null; } catch { /* storage blocked */ }
    const seed = query.get("spawnseed");
    const random = env.random ?? (seed !== null && Number.isFinite(Number(seed)) ? seededRandom(Number(seed)) : Math.random);
    chosen = pickSpawn(random, last);
    try { env.storage?.setItem(LAST_KEY, chosen.id); } catch { /* storage blocked */ }
  }
  return { id: chosen.id, x: chosen.x, z: chosen.z, facing: chosen.yaw };
}
