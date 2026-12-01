/** ART-111.3: winter chimney/vent steam puffs over building roofs. Ghosts. */
import type { Building, WorldData } from "../world/types.ts";
import type { AmbientDensity } from "./ambientWalkers.ts";

export interface SteamVent {
  x: number;
  y: number;
  z: number;
  phase: number;
}

export interface SteamState {
  vents: SteamVent[];
  density: AmbientDensity;
  time: number;
}

const COUNT: Record<AmbientDensity, number> = {
  off: 0,
  low: 6,
  medium: 14,
  high: 24,
};

function centroid(building: Building): { x: number; z: number } | null {
  const ring = building.rings[0];
  if (!ring || ring.length < 6) return null;
  let sx = 0;
  let sz = 0;
  const n = ring.length / 2;
  for (let i = 0; i < n; i++) {
    sx += ring[i * 2]!;
    sz += ring[i * 2 + 1]!;
  }
  return { x: sx / n, z: sz / n };
}

function hash(seed: number): number {
  let x = seed | 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/** Pick solid buildings tall enough to host a vent. */
export function collectSteamSites(
  world: WorldData,
  heightAt: (x: number, z: number) => number,
  seed = 9,
): SteamVent[] {
  const candidates: SteamVent[] = [];
  for (let i = 0; i < world.buildings.length; i++) {
    const building = world.buildings[i]!;
    if (!building.solid || building.height < 8) continue;
    const c = centroid(building);
    if (!c) continue;
    const base = heightAt(c.x, c.z);
    candidates.push({
      x: c.x + (hash(seed + i * 13) - 0.5) * 2,
      y: base + building.height + 0.4,
      z: c.z + (hash(seed + i * 29) - 0.5) * 2,
      phase: hash(seed + i * 41) * Math.PI * 2,
    });
  }
  // Spread picks across the list.
  candidates.sort((a, b) => a.x + a.z - (b.x + b.z));
  return candidates;
}

export function createSteamState(
  sites: SteamVent[],
  density: AmbientDensity,
): SteamState {
  const n = Math.min(COUNT[density], sites.length);
  const step = sites.length > 0 ? sites.length / Math.max(n, 1) : 1;
  const vents: SteamVent[] = [];
  for (let i = 0; i < n; i++) {
    const site = sites[Math.min(sites.length - 1, Math.floor(i * step))]!;
    vents.push({ ...site });
  }
  return { vents, density, time: 0 };
}

export function stepSteam(state: SteamState, dt: number): SteamState {
  if (state.density === "off") return state;
  return { ...state, time: state.time + dt };
}
