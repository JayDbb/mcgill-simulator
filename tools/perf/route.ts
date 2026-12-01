/** The fixed route: shortest paths over the mapped ways between the same stops every time. */
import { PLAY_SPAWN } from "../../src/ui/spawn.ts";
import { loadRealWorld } from "../../tests/helpers.ts";
import { gameCampus, samples, solidProbe, standable } from "../../tests/robustness.ts";

/** Visited in order: the spawn, heavy spots by the landmarks, the open lawn, and back. */
export const STOPS: readonly (readonly [number, number])[] = [
  [PLAY_SPAWN.x, PLAY_SPAWN.z], // Roddick Gates
  [-74.4, 68.8], // libraries
  [-104, -50], // Lower Field
  [-110.8, -151.5], // Arts
  [-128, -227], // James
  [-280, -370], // Strathcona
  [-215.8, -31.5], // Leacock
  [-494, 150], // McIntyre
  [45, -55], // Burnside
  [PLAY_SPAWN.x, PLAY_SPAWN.z],
];

export async function fixedRoute(): Promise<[number, number][]> {
  const world = await loadRealWorld();
  const { drawn, tops } = gameCampus(world);
  const probe = solidProbe(drawn, tops);
  const points: [number, number][] = [];
  const links: { to: number; length: number }[][] = [];
  const ids = new Map<string, number>();
  const node = (x: number, z: number): number => {
    const key = `${x.toFixed(2)},${z.toFixed(2)}`;
    let id = ids.get(key);
    if (id === undefined) {
      ids.set(key, (id = points.push([x, z]) - 1));
      links.push([]);
    }
    return id;
  };
  for (const way of world.ways) {
    const p = way.points;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
      if (!samples(ax, az, bx, bz).every(([x, z]) => standable(x, z, world, probe))) continue;
      const [a, b] = [node(ax, az), node(bx, bz)];
      const length = Math.hypot(bx - ax, bz - az);
      links[a]!.push({ to: b, length });
      links[b]!.push({ to: a, length });
    }
  }
  const shortest = (start: number): number[] => {
    const distance = points.map(() => Infinity);
    const previous = points.map(() => -1);
    distance[start] = 0;
    const open = new Set([start]);
    while (open.size) {
      let here = -1;
      for (const id of open) if (here < 0 || distance[id]! < distance[here]!) here = id;
      open.delete(here);
      for (const { to, length } of links[here]!) {
        if (distance[here]! + length < distance[to]!) {
          distance[to] = distance[here]! + length;
          previous[to] = here;
          open.add(to);
        }
      }
    }
    return previous;
  };
  // The largest connected network, so that a short isolated way near a stop cannot trap the route.
  const seen = new Set<number>();
  let main = new Set<number>();
  for (let id = 0; id < points.length; id++) {
    if (seen.has(id)) continue;
    const found = new Set([id]);
    for (const here of found) for (const { to } of links[here]!) found.add(to);
    for (const here of found) seen.add(here);
    if (found.size > main.size) main = found;
  }
  const stops = STOPS.map(([x, z]) => {
    let best = -1;
    let least = Infinity;
    for (const id of main) {
      const d = Math.hypot(points[id]![0] - x, points[id]![1] - z);
      if (d < least) [best, least] = [id, d];
    }
    return best;
  });
  const route: [number, number][] = [points[stops[0]!]!];
  for (let leg = 0; leg + 1 < stops.length; leg++) {
    const previous = shortest(stops[leg]!);
    const back: [number, number][] = [];
    for (let at = stops[leg + 1]!; at !== stops[leg]!; at = previous[at]!) back.push(points[at]!);
    route.push(...back.reverse());
  }
  return route;
}

export const routeLength = (route: readonly (readonly [number, number])[]): number =>
  route.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - route[i]![0], z - route[i]![1]), 0);
