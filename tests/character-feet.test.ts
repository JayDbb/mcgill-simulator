/**
 * ART-118: no boot sinks into the ground that is drawn, at any phase of any gait, on a flat
 * paved path, on stair treads and on a slope. "Drawn" is the terrain plus the lift of the street or
 * path surface (the ground layer's own LIFT table) and the stair treads, which the collision shares.
 */
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { createPlayer, type PlayerState } from "../src/player/controller.ts";
import { createCharacter } from "../src/render/character/character.ts";
import { liftSampler } from "../src/render/character/feet.ts";
import { stairTreads } from "../src/render/layers/ground/build.ts";
import { ribbonsOf } from "../src/render/layers/ground/ways.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";

/** A boot may sink at most this far (1 cm) below the drawn ground. */
const LIMIT = 0.01;

type Gait = "idle" | "walk" | "run";
const SPEED: Record<Gait, number> = { idle: 0, walk: 3.2, run: 7 };
const DT = 1 / 60;

let world: WorldData;
let collision: FootprintCollision;
let lift: ReturnType<typeof liftSampler>;

beforeAll(async () => {
  world = await loadRealWorld();
  collision = new FootprintCollision(world, { replaced: new Set(), solids: [], treads: stairTreads(world, []) });
  lift = liftSampler(world);
});

const drawn = (x: number, z: number, fromY: number): number =>
  Math.max(collision.surfaceHeight(x, z, fromY), collision.terrainHeight(x, z) + lift(x, z));

/** Walks the real animator along a polyline and returns the deepest boot vertex below the drawn ground, in metres. */
function worstSink(points: [number, number][], gait: Gait, laps = 2): number {
  const character = createCharacter(collision, "red", undefined, lift);
  const mesh = character.object.getObjectByName("winter-student") as THREE.SkinnedMesh;
  const geometry = mesh.geometry;
  const color = geometry.getAttribute("color");
  const ink = geometry.getAttribute("ink");
  const position = geometry.getAttribute("position");
  const wanted = ["#6b4129", "#201a1c"].map((hex) => new THREE.Color(hex));
  const boots: number[] = [];
  for (let i = 0; i < position.count; i++) {
    if (ink.getX(i) > 0.5 || position.getY(i) > 0.27) continue;
    if (wanted.some((c) => Math.abs(c.r - color.getX(i)) + Math.abs(c.g - color.getY(i)) + Math.abs(c.b - color.getZ(i)) < 1e-4)) boots.push(i);
  }
  expect(boots.length).toBeGreaterThan(40);
  const [first, second] = [points[0]!, points[1]!];
  const heading = Math.atan2(second[0] - first[0], -(second[1] - first[1]));
  const base = createPlayer(collision, first[0], first[1], heading);
  let state: PlayerState = base;
  let along = 0;
  const length = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1]), 0);
  const at = (d: number): { x: number; z: number; facing: number } => {
    let rest = d;
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (rest <= seg || i === points.length - 1) {
        const t = Math.min(1, rest / seg);
        return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, facing: Math.atan2(b[0] - a[0], -(b[1] - a[1])) };
      }
      rest -= seg;
    }
    throw new Error("empty path");
  };
  let worst = 0;
  const frames = Math.round((gait === "idle" ? 4 : (length * laps) / SPEED[gait]) / DT);
  const v = new THREE.Vector3();
  for (let frame = 0; frame < frames; frame++) {
    along += SPEED[gait] * DT;
    const here = at(along % length);
    const y = collision.surfaceHeight(here.x, here.z, state.position.y);
    state = { ...base, position: { x: here.x, y, z: here.z }, anim: gait === "idle" ? "idle" : gait, facing: here.facing };
    character.step(state, DT);
    character.update(state.position, here.facing, 1);
    character.object.updateMatrixWorld(true);
    if (frame < 30) continue;
    for (const i of boots) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      worst = Math.max(worst, drawn(v.x, v.z, y) - v.y);
    }
  }
  return worst;
}

/** The longest ribbons of a kind, as polylines. */
function ways(match: (r: ReturnType<typeof ribbonsOf>[number]) => boolean): [number, number][][] {
  return ribbonsOf(world).filter(match).map((r) => {
    const out: [number, number][] = [];
    for (let i = 0; i < r.points.length; i += 2) out.push([r.points[i]!, r.points[i + 1]!]);
    return out;
  });
}

const near = (path: [number, number][], x: number, z: number): boolean => Math.hypot(path[0]![0] - x, path[0]![1] - z) < 1;

describe("boots stand on the drawn ground (ART-118)", () => {
  const gaits: Gait[] = ["idle", "walk", "run"];

  it.each(gaits)("flat paving, %s", (gait) => {
    // The main avenue's paving stones, running across the campus on a gentle slope.
    const path = ways((r) => r.surface === "pavers" && r.role === "path" && r.points.length >= 4).find((p) => near(p, 66.4, -1.5))!;
    expect(path).toBeDefined();
    expect(worstSink(path.slice(0, 2), gait)).toBeLessThan(LIMIT);
  });

  it.each(gaits)("a steep paved sidewalk, %s", (gait) => {
    const path = ways((r) => r.surface === "pavers" && r.role === "sidewalk").find((p) => near(p, -240.1, -53.1))!;
    expect(path).toBeDefined();
    expect(worstSink(path.slice(0, 2), gait)).toBeLessThan(LIMIT);
  });

  it.each(["walk", "run"] as const)("stair treads, %s", (gait) => {
    const steps = ribbonsOf(world).filter((r) => r.role === "steps" && r.points.length >= 4);
    const treads = stairTreads(world, []);
    expect(treads.length).toBeGreaterThan(20);
    // The steps with the most treads, walked along their centreline.
    const best = steps
      .map((r) => ({ r, n: treads.filter((t) => Math.hypot((t.ax + t.bx) / 2 - r.points[0]!, (t.az + t.bz) / 2 - r.points[1]!) < 12).length }))
      .sort((a, b) => b.n - a.n)[0]!.r;
    const path: [number, number][] = [];
    for (let i = 0; i < best.points.length; i += 2) path.push([best.points[i]!, best.points[i + 1]!]);
    expect(worstSink(path, gait, 2)).toBeLessThan(LIMIT);
  });
});
