/** TEST-504.2: one continuous walk from the spawn over mapped ways, up the hill and over mapped stairs. */
import { describe, expect, it } from "vitest";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";
import { gameCampus, follow, samples, solidProbe, standable, type SolidProbe } from "./robustness.ts";

interface Node {
  x: number;
  z: number;
  links: { to: number; length: number; stairs?: string }[];
}

/** Way vertices shared between ways join them; segments through footprints are left out. */
function wayGraph(world: WorldData, probe: SolidProbe): Node[] {
  const nodes: Node[] = [];
  const ids = new Map<string, number>();
  const node = (x: number, z: number): number => {
    const k = `${x.toFixed(2)},${z.toFixed(2)}`;
    let id = ids.get(k);
    if (id === undefined) {
      ids.set(k, (id = nodes.push({ x, z, links: [] }) - 1));
    }
    return id;
  };
  for (const way of world.ways) {
    const p = way.points;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
      if (!samples(ax, az, bx, bz).every(([x, z]) => standable(x, z, world, probe))) continue;
      const [a, b] = [node(ax, az), node(bx, bz)];
      const link = { length: Math.hypot(bx - ax, bz - az), stairs: way.kind === "steps" ? way.id : undefined };
      nodes[a]!.links.push({ to: b, ...link });
      nodes[b]!.links.push({ to: a, ...link });
    }
  }
  return nodes;
}

/** Dijkstra: distance and previous node from `start` to every connected node. */
function shortest(nodes: Node[], start: number): { distance: number[]; previous: number[] } {
  const distance = nodes.map(() => Infinity);
  const previous = nodes.map(() => -1);
  distance[start] = 0;
  const open = new Set([start]);
  while (open.size) {
    let here = -1;
    for (const id of open) if (here < 0 || distance[id]! < distance[here]!) here = id;
    open.delete(here);
    for (const { to, length } of nodes[here]!.links) {
      if (distance[here]! + length < distance[to]!) {
        distance[to] = distance[here]! + length;
        previous[to] = here;
        open.add(to);
      }
    }
  }
  return { distance, previous };
}

const trace = (previous: number[], to: number): number[] => {
  const path = [to];
  while (previous[path[0]!]! >= 0) path.unshift(previous[path[0]!]!);
  return path;
};

describe("TEST-504.2 long route over the hill and the mapped stairs", () => {
  it("tours every connected flight of stairs and the highest walkway, then returns to the spawn", async () => {
    const pack = await loadRealWorld();
    // Landmarks stand in for their footprints, as in the game.
    const campus = gameCampus(pack);
    const world = campus.drawn;
    const collision = new FootprintCollision(pack, campus.overrides);
    const probe = solidProbe(world);
    const nodes = wayGraph(world, probe);

    // The graph node nearest the spawn that can be walked to in a straight line.
    const home = nodes
      .map((n, id) => ({ id, d: Math.hypot(n.x - PLAY_SPAWN.x, n.z - PLAY_SPAWN.z), links: n.links.length }))
      .filter((n) => n.links && samples(PLAY_SPAWN.x, PLAY_SPAWN.z, nodes[n.id]!.x, nodes[n.id]!.z)
        .every(([x, z]) => standable(x, z, world, probe)))
      .sort((a, b) => a.d - b.d)[0]!.id;
    const connected = shortest(nodes, home).distance.map(Number.isFinite);

    const flights = new Map<string, [number, number]>();
    nodes.forEach((n, a) => {
      for (const { to, stairs } of n.links) if (stairs && connected[a] && !flights.has(stairs)) flights.set(stairs, [a, to]);
    });
    const available = flights.size;
    const summit = nodes
      .map((n, id) => ({ id, h: connected[id] ? collision.terrainHeight(n.x, n.z) : -Infinity }))
      .sort((a, b) => b.h - a.h)[0]!;

    const route = [home];
    const walkedFlights = new Set<string>();
    const extend = (path: number[]): void => {
      for (const id of path.slice(1)) {
        const stairs = nodes[route[route.length - 1]!]!.links.find((l) => l.to === id && l.stairs)?.stairs;
        if (stairs) {
          walkedFlights.add(stairs);
          flights.delete(stairs);
        }
        route.push(id);
      }
    };
    // Nearest unwalked flight each time, then over its first segment.
    while (flights.size) {
      const { distance, previous } = shortest(nodes, route[route.length - 1]!);
      const [, [a, b]] = [...flights].sort(([, p], [, q]) =>
        Math.min(distance[p[0]]!, distance[p[1]]!) - Math.min(distance[q[0]]!, distance[q[1]]!))[0]!;
      const [near, far] = distance[a]! <= distance[b]! ? [a, b] : [b, a];
      extend(trace(previous, near));
      extend([near, far]);
    }
    for (const goal of [summit.id, home]) extend(trace(shortest(nodes, route[route.length - 1]!).previous, goal));

    const points: [number, number][] = [[PLAY_SPAWN.x, PLAY_SPAWN.z]];
    for (const id of [...route, home]) {
      const [x, z] = points[points.length - 1]!;
      points.push(...samples(x, z, nodes[id]!.x, nodes[id]!.z).slice(1));
    }
    points.push(...samples(nodes[home]!.x, nodes[home]!.z, PLAY_SPAWN.x, PLAY_SPAWN.z).slice(1));

    for (const sprint of [false, true]) {
      let steps = 0;
      let metres = 0;
      let climbed = 0;
      let highest = -Infinity;
      let lowest = Infinity;
      let airborne = 0;
      let last = { x: PLAY_SPAWN.x, y: collision.terrainHeight(PLAY_SPAWN.x, PLAY_SPAWN.z), z: PLAY_SPAWN.z };
      const failure = follow(points, sprint, collision, world, probe, ({ position, mode }) => {
        steps++;
        metres += Math.hypot(position.x - last.x, position.z - last.z);
        climbed += Math.max(0, position.y - last.y);
        highest = Math.max(highest, position.y);
        lowest = Math.min(lowest, position.y);
        if (mode !== "ground") airborne++;
        last = position;
      });
      console.log(`route (${sprint ? "sprint" : "walk"}): ${(metres / 1000).toFixed(2)} km, ${(steps / 3600).toFixed(1)} simulated min, ` +
        `${climbed.toFixed(0)} m climbed, height ${lowest.toFixed(1)}..${highest.toFixed(1)} m, ${walkedFlights.size}/${available} connected stair ways, ${airborne} airborne steps`);
      expect(failure).toBeNull();
      expect(Math.hypot(last.x - PLAY_SPAWN.x, last.z - PLAY_SPAWN.z)).toBeLessThan(0.2);
      expect(highest).toBeCloseTo(summit.h, 0);
      expect(metres).toBeGreaterThan(5000);
      expect(climbed).toBeGreaterThan(200);
    }
    expect(walkedFlights.size).toBe(available);
    expect(walkedFlights.size).toBeGreaterThan(30);
  }, 120_000);
});
