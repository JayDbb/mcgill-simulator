/** TEST-504: shared harness for the world robustness fuzzes. */
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { closestOnSegment, pointInRings } from "../src/core/geometry2d.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { buildLandmarks, type BuiltLandmarks } from "../src/render/landmarks/build.ts";
import { stairTreads } from "../src/render/layers/ground/build.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import type { FootprintCollision } from "../src/world/collision.ts";
import type { Building, Way, WorldData } from "../src/world/types.ts";

/** Set by `npm run test:robustness`; the default is a sample small enough for CI. */
export const FULL = process.env.ROBUSTNESS === "full";

/** Mulberry32: small seeded generator, so every failure replays exactly. */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Boxed {
  building: Building;
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/** Independent of the collision index under test: bounding boxes, then raw geometry. */
export function solidProbe(world: WorldData, tops: ReadonlyMap<string, number> = new Map()) {
  const boxed: Boxed[] = world.buildings.filter((b) => b.solid).map((building) => {
    const box = { building, minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
    for (const ring of building.rings) {
      for (let i = 0; i < ring.length; i += 2) {
        box.minX = Math.min(box.minX, ring[i]!);
        box.maxX = Math.max(box.maxX, ring[i]!);
        box.minZ = Math.min(box.minZ, ring[i + 1]!);
        box.maxZ = Math.max(box.maxZ, ring[i + 1]!);
      }
    }
    return box;
  });
  // Buckets keep the full run fast without sharing code with FootprintCollision.
  const SIZE = 32;
  const buckets = new Map<string, Boxed[]>();
  for (const item of boxed) {
    for (let i = Math.floor((item.minX - 2) / SIZE); i <= Math.floor((item.maxX + 2) / SIZE); i++) {
      for (let j = Math.floor((item.minZ - 2) / SIZE); j <= Math.floor((item.maxZ + 2) / SIZE); j++) {
        const k = `${i},${j}`;
        buckets.set(k, [...(buckets.get(k) ?? []), item]);
      }
    }
  }
  /** `feet` leaves out landmark pieces that end below them; footprints block at any height. */
  const near = (x: number, z: number, reach: number, feet = -Infinity): Boxed[] =>
    (buckets.get(`${Math.floor(x / SIZE)},${Math.floor(z / SIZE)}`) ?? []).filter(
      (b) => x >= b.minX - reach && x <= b.maxX + reach && z >= b.minZ - reach && z <= b.maxZ + reach &&
        feet < (tops.get(b.building.id) ?? Infinity));

  return {
    /** The solid building whose footprint contains the point. */
    inside(x: number, z: number, feet?: number): Building | undefined {
      return near(x, z, 0, feet).find((b) => pointInRings(x, z, b.building.rings))?.building;
    },
    /** Distance to the nearest solid wall, capped at `reach` (at most 2 m). */
    wallDistance(x: number, z: number, reach = 2, feet?: number): number {
      let best = reach;
      for (const { building } of near(x, z, reach, feet)) {
        for (const ring of building.rings) {
          const n = ring.length / 2;
          for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            const c = closestOnSegment(x, z, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
            best = Math.min(best, Math.hypot(x - c.x, z - c.z));
          }
        }
      }
      return best;
    },
  };
}

export type SolidProbe = ReturnType<typeof solidProbe>;

/**
 * The campus as the game builds it: hand-built landmarks stand in for their footprints.
 * `drawn` is the ground truth for the probe. Replaced buildings give way to the landmark
 * prisms that stand on the ground or on a floor and block; floors and overhead pieces are
 * left out.
 */
export function gameCampus(
  world: WorldData,
): { overrides: BuiltLandmarks; drawn: WorldData; tops: Map<string, number>; barriers: Set<string> } {
  const built = buildLandmarks(world);
  const overrides = { ...built, treads: stairTreads(world, built.solids) };
  const tops = new Map<string, number>();
  /** Ids of the thin fence and net prisms: collision lets a capsule that starts inside a barrier walk out of it. */
  const barriers = new Set<string>();
  const grounded = overrides.solids.flatMap((solid, i): Building[] => {
    // A barrier (a fence or net) is not a building: it blocks walking but a teleport may land beside it.
    if (solid.floor || solid.barrier) return [];
    const ring = solid.rings[0]!;
    const points = Array.from({ length: ring.length / 2 }, (_, k) => [ring[k * 2]!, ring[k * 2 + 1]!] as const);
    const centre = [0, 1].map((axis) => points.reduce((sum, p) => sum + p[axis]!, 0) / points.length) as [number, number];
    let ground = Math.max(...points.map(([x, z]) => sampleTerrain(world.terrain, x, z)));
    // A column on a portico stands on its floor.
    for (const floor of overrides.solids) {
      if (floor.floor && pointInRings(centre[0], centre[1], floor.rings)) ground = Math.max(ground, floor.top);
    }
    if (solid.base > ground + 0.5) return [];
    const range = overrides.ranges.find((r) => i >= r.solidStart && i < r.solidStart + r.solidCount)!;
    const source = world.buildings.find((b) => overrides.replaced.has(b.id))!;
    const id = `${range.name}/${i}`;
    tops.set(id, solid.top);
    if (solid.barrier) barriers.add(id);
    return [{ ...source, id, rings: solid.rings, solid: true, height: solid.top - ground }];
  });
  const kept = world.buildings.filter((b) => !overrides.replaced.has(b.id));
  return { overrides, drawn: { ...world, buildings: [...kept, ...grounded] }, tops, barriers };
}

export interface Approach {
  building: string;
  x: number;
  z: number;
  /** Yaw that faces the wall. */
  yaw: number;
}

/** Free starting points spread along each solid building's outline, facing its wall. */
export function approaches(
  world: WorldData, collision: FootprintCollision, probe: SolidProbe, building: Building, count: number, next: () => number,
): Approach[] {
  const edges: { ax: number; az: number; bx: number; bz: number; length: number }[] = [];
  for (const ring of building.rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [ax, az, bx, bz] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!];
      edges.push({ ax, az, bx, bz, length: Math.hypot(bx - ax, bz - az) });
    }
  }
  const perimeter = edges.reduce((sum, e) => sum + e.length, 0);
  const found: Approach[] = [];
  const offset = next();
  for (let attempt = 0; attempt < count * 4 && found.length < count; attempt++) {
    let along = (((attempt + offset) / count + Math.floor(attempt / count) * 0.37) % 1) * perimeter;
    const edge = edges.find((e) => (along -= e.length) <= 0) ?? edges[edges.length - 1]!;
    if (edge.length < 1e-3) continue;
    const t = 1 + along / edge.length;
    const px = edge.ax + (edge.bx - edge.ax) * t;
    const pz = edge.az + (edge.bz - edge.az) * t;
    let nx = (edge.bz - edge.az) / edge.length;
    let nz = -(edge.bx - edge.ax) / edge.length;
    if (pointInRings(px + nx * 0.05, pz + nz * 0.05, building.rings)) [nx, nz] = [-nx, -nz];
    for (const away of [1.5, 0.8, 0.4]) {
      const x = px + nx * away;
      const z = pz + nz * away;
      const { bounds } = world;
      if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) continue;
      if (probe.inside(x, z) || probe.wallDistance(x, z, 0.5) < PLAYER.radius + 0.01) continue;
      // Nothing walks or teleports onto a face steeper than the uphill limit.
      if (collision.steepUphill(x, z)) continue;
      found.push({ building: building.id, x, z, yaw: Math.atan2(-nx, nz) });
      break;
    }
  }
  return found;
}

/** Wall overlap that counts as entering a solid. Collision leaves a 1 mm skin. */
export const OVERLAP_TOLERANCE = 0.02;

/** Why a state is illegal, or null. */
export function violation(state: PlayerState, collision: FootprintCollision, probe: SolidProbe): string | null {
  const { x, y, z } = state.position;
  if (![x, y, z].every(Number.isFinite)) return "non-finite position";
  const ground = collision.terrainHeight(x, z);
  if (y < ground - 1e-6) return `${(ground - y).toFixed(3)} m below terrain`;
  const entered = probe.inside(x, z, y);
  if (entered) return `inside ${entered.id}`;
  const clearance = probe.wallDistance(x, z, 0.5, y);
  if (clearance < PLAYER.radius - OVERLAP_TOLERANCE) return `overlaps a wall (${clearance.toFixed(3)} m)`;
  return null;
}

/**
 * How far the player can get from where they stand, by breadth-first search over short
 * walks and jumps through the real controller, so a way out may turn corners.
 * Stops as soon as `enough` metres is reached.
 */
export function bestEscape(
  state: PlayerState, collision: FootprintCollision, world: WorldData, enough: number,
): number {
  const origin = state.position;
  const key = (s: PlayerState): string => `${Math.round(s.position.x * 2)},${Math.round(s.position.z * 2)}`;
  const seen = new Set([key(state)]);
  const queue = [state];
  let best = 0;
  for (let head = 0; head < queue.length && head < 200; head++) {
    for (const jump of [false, true]) {
      for (let h = 0; h < 16; h++) {
        let trial = queue[head]!;
        // Backing away from wherever the player was heading is the likeliest way out.
        const intent: MoveIntent = { forward: 1, right: 0, sprint: true, jump: false, cameraYaw: queue[head]!.facing + Math.PI + (h / 16) * Math.PI * 2 };
        for (let i = 0; i < 60 && (i < 12 || trial.mode !== "ground"); i++) {
          trial = stepPlayer(trial, { ...intent, jump: jump && i === 0 }, collision, world.bounds, FIXED_DT);
          best = Math.max(best, Math.hypot(trial.position.x - origin.x, trial.position.z - origin.z));
          if (best >= enough) return best;
        }
        if (trial.mode === "ground" && !seen.has(key(trial))) {
          seen.add(key(trial));
          queue.push(trial);
        }
      }
    }
  }
  return best;
}

export const settle = (state: PlayerState, collision: FootprintCollision, world: WorldData): PlayerState => {
  const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };
  for (let i = 0; i < 600 && state.mode !== "ground"; i++) {
    state = stepPlayer(state, idle, collision, world.bounds, FIXED_DT);
  }
  return state;
};

/** One seeded burst of mixed walking, sprinting, jumping, double jumping and climbing into a wall. */
export function attack(
  start: Approach,
  next: () => number,
  collision: FootprintCollision,
  world: WorldData,
  probe: SolidProbe,
  steps: number,
  visit?: (state: PlayerState) => void,
): { end: PlayerState; failure: string | null } {
  let state = createPlayer(collision, start.x, start.z, start.yaw);
  const doubleJump = next() < 0.5;
  let intent: MoveIntent = { forward: 1, right: 0, sprint: false, jump: false, cameraYaw: start.yaw };
  let hold = 0;
  let jumpEvery = 0;
  for (let i = 0; i < steps; i++) {
    if (hold-- <= 0) {
      hold = 8 + Math.floor(next() * 50);
      // Mostly into the wall at all angles, sometimes away or along it.
      const spread = next() < 0.8 ? 1.5 : Math.PI;
      intent = {
        forward: next() < 0.92 ? 1 : -1,
        right: next() < 0.2 ? (next() < 0.5 ? -1 : 1) : 0,
        sprint: next() < 0.6,
        jump: false,
        cameraYaw: start.yaw + (next() * 2 - 1) * spread,
      };
      const style = next();
      jumpEvery = style < 0.5 ? 0 : style < 0.75 ? 1 : 12 + Math.floor(next() * 30);
    }
    state = stepPlayer(
      state, { ...intent, jump: jumpEvery > 0 && i % jumpEvery === 0 }, collision, world.bounds, FIXED_DT, { doubleJump },
    );
    visit?.(state);
    const why = violation(state, collision, probe);
    if (why) {
      const { x, y, z } = state.position;
      return { end: state, failure: `step ${i} ${state.mode} at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}: ${why}` };
    }
  }
  return { end: state, failure: null };
}

/** A point a capsule can stand on: inside the data and clear of every footprint. */
export function standable(x: number, z: number, world: WorldData, probe: SolidProbe): boolean {
  const { bounds } = world;
  return x > bounds.minX && x < bounds.maxX && z > bounds.minZ && z < bounds.maxZ &&
    !probe.inside(x, z) && probe.wallDistance(x, z, 0.5) > PLAYER.radius + 0.02;
}

/** Half-metre samples along a straight segment, both ends included. */
export function samples(ax: number, az: number, bx: number, bz: number): [number, number][] {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
  return Array.from({ length: n + 1 }, (_, k) => [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
}

/** Stretches of a way a capsule can follow: footprints (passages, tunnels) and the data edge split them. */
export function clearRuns(way: Way, world: WorldData, probe: SolidProbe): [number, number][][] {
  const runs: [number, number][][] = [[]];
  const p = way.points;
  for (let i = 0; i + 3 < p.length; i += 2) {
    for (const [x, z] of samples(p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!)) {
      if (standable(x, z, world, probe)) runs[runs.length - 1]!.push([x, z]);
      else if (runs[runs.length - 1]!.length) runs.push([]);
    }
  }
  return runs.filter((points) => points.length > 1);
}

/** Walks the controller from point to point; returns why it failed, or null. */
export function follow(
  points: [number, number][], sprint: boolean, collision: FootprintCollision, world: WorldData, probe: SolidProbe,
  visit?: (state: PlayerState) => void,
): string | null {
  let state = createPlayer(collision, points[0]![0], points[0]![1]);
  for (const [tx, tz] of points.slice(1)) {
    let steps = 0;
    while (Math.hypot(tx - state.position.x, tz - state.position.z) > 0.15) {
      const cameraYaw = Math.atan2(tx - state.position.x, -(tz - state.position.z));
      state = stepPlayer(state, { forward: 1, right: 0, sprint, jump: false, cameraYaw }, collision, world.bounds, FIXED_DT);
      visit?.(state);
      const why = violation(state, collision, probe);
      if (why || ++steps > 90) return `${why ?? "blocked"} at ${state.position.x.toFixed(1)}, ${state.position.z.toFixed(1)}`;
    }
  }
  return null;
}

/**
 * The shortest walk on a 1 m grid between two points, by the moves the slope test uses and the same capsule sweeps as
 * the controller, as cell centres from start to end; empty when there is none. The end snaps to a reachable cell within `snap` m.
 */
export function route(
  collision: FootprintCollision, world: WorldData, from: { x: number; z: number }, to: { x: number; z: number }, snap = 3,
): [number, number][] {
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const cols = Math.floor(maxX - minX) + 1;
  const rows = Math.floor(maxZ - minZ) + 1;
  const index = (x: number, z: number): number => Math.round(z - minZ) * cols + Math.round(x - minX);
  const previous = new Int32Array(cols * rows).fill(-2);
  const queue: [number, number][] = [[Math.round(from.x), Math.round(from.z)]];
  previous[index(queue[0]![0], queue[0]![1])] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, z] = queue[head]!;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < minX || nz < minZ || nx > maxX || nz > maxZ || previous[index(nx, nz)] !== -2) continue;
      const a = { x, y: collision.terrainHeight(x, z), z };
      const b = { x: nx, y: collision.terrainHeight(nx, nz), z: nz };
      if (collision.sweepCapsule(a, b, PLAYER.radius, PLAYER.height).length) continue;
      const up = collision.steepUphill(nx, nz);
      if (up && dx * up.x + dz * up.z > 0 && b.y > a.y) continue;
      previous[index(nx, nz)] = index(x, z);
      queue.push([nx, nz]);
    }
  }
  let end = -1;
  let best = Infinity;
  for (let dx = -snap; dx <= snap; dx++) {
    for (let dz = -snap; dz <= snap; dz++) {
      const x = Math.round(to.x) + dx;
      const z = Math.round(to.z) + dz;
      if (x < minX || z < minZ || x > maxX || z > maxZ || previous[index(x, z)] === -2) continue;
      const d = Math.hypot(x - to.x, z - to.z);
      if (d < best) [end, best] = [index(x, z), d];
    }
  }
  const cells: [number, number][] = [];
  for (let k = end; k >= 0; k = previous[k]!) cells.push([k % cols + minX, Math.floor(k / cols) + minZ]);
  return cells.reverse();
}
