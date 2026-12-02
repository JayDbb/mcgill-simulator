/**
 * ART-118: no boot sinks into the ground that is drawn, at any phase of any gait, on a flat
 * paved path, on a slope, and up and down every mapped staircase at walk, run and sprint. The
 * ground truth is the drawn thing itself: the stair mesh the ground layer builds, read triangle
 * by triangle, over the terrain plus the lift of the street or path surface (the layer's own table).
 * The stairs are walked by the real controller on the game's own collision, landmarks included.
 */
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, type PlayerState } from "../src/player/controller.ts";
import { createCharacter, type Character } from "../src/render/character/character.ts";
import { BOOT_REACH, drawnSurface, type SurfaceAt } from "../src/render/character/feet.ts";
import { buildDetails, stairTreads } from "../src/render/layers/ground/build.ts";
import { ribbonsOf } from "../src/render/layers/ground/ways.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { drawnTops } from "./drawn-tops.ts";
import { loadRealWorld } from "./helpers.ts";
import { clearRuns, gameCampus, solidProbe } from "./robustness.ts";

/** A boot may sink at most this far (1 cm) below the drawn ground. */
const LIMIT = 0.01;

type Gait = "idle" | "walk" | "run" | "sprint";
/** Metres per second: walking, a jog, and the sprint (PLAYER.sprintSpeed). */
const SPEED: Record<Gait, number> = { idle: 0, walk: PLAYER.walkSpeed, run: 5, sprint: PLAYER.sprintSpeed };
const DT = 1 / 60;

let world: WorldData;
let collision: FootprintCollision;
/** What the ground layer draws, read from its own meshes: paving over terrain, and over it the treads. */
let drawn: (x: number, z: number) => number;
/** Terrain and paving only: what the avatar knew of the ground before it was told of the treads. */
let paving: SurfaceAt;
let campusOf: ReturnType<typeof gameCampus> | undefined;
let stairCollisionOf: FootprintCollision | undefined;

beforeAll(async () => {
  world = await loadRealWorld();
  collision = new FootprintCollision(world, { replaced: new Set(), solids: [], treads: stairTreads(world, []) });
  paving = drawnSurface(world);
  const stairMesh = drawnTops(buildDetails(world).stairs);
  drawn = (x, z) => Math.max(paving(x, z), stairMesh(x, z));
}, 60_000);

/** The vertices of the boots' soles and uppers, to read where they are once skinned. */
function rig(character: Character): { mesh: THREE.SkinnedMesh; boots: number[] } {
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
  return { mesh, boots };
}

/** How far the deepest boot vertex is below the drawn ground now, in metres (negative: above); ground beyond reach of `feet` is left out. */
function sinkNow(mesh: THREE.SkinnedMesh, boots: number[], every = 1, feet = Infinity): number {
  const v = new THREE.Vector3();
  let worst = -Infinity;
  for (let k = 0; k < boots.length; k += every) {
    mesh.getVertexPosition(boots[k]!, v).applyMatrix4(mesh.matrixWorld);
    const ground = drawn(v.x, v.z);
    // Ground more than a step above the feet is a wall to the boot, not a surface under it (the legs reach BOOT_REACH).
    if (ground - feet > BOOT_REACH) continue;
    worst = Math.max(worst, ground - v.y);
  }
  return worst;
}

/** Walks the animator along a straight line on the collision surface; returns the deepest sink. */
function worstSink(points: [number, number][], gait: Gait, laps = 2): number {
  const character = createCharacter(collision, "red", undefined, paving);
  const { mesh, boots } = rig(character);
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
  for (let frame = 0; frame < frames; frame++) {
    along += SPEED[gait] * DT;
    const here = at(along % length);
    const y = collision.surfaceHeight(here.x, here.z, state.position.y);
    state = { ...base, position: { x: here.x, y, z: here.z }, anim: gait === "idle" ? "idle" : gait === "walk" ? "walk" : "run", facing: here.facing };
    character.step(state, DT);
    character.update(state.position, here.facing, 1);
    character.object.updateMatrixWorld(true);
    if (frame >= 30) worst = Math.max(worst, sinkNow(mesh, boots));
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

/**
 * Every mapped flight, up and down, walked by the real controller on the game's collision (the
 * treads, landmarks and all), with the avatar drawn as the game draws it. Returns the worst sink
 * over the walk and the flights walked. Every other frame and boot vertex is read, for speed.
 */
function sweepStairs(gait: "walk" | "run" | "sprint", under: "drawn" | "paving"): { worst: number; at: string; runs: number } {
  campusOf ??= gameCampus(world);
  const campus = campusOf;
  stairCollisionOf ??= new FootprintCollision(world, campus.overrides);
  const stairCollision = stairCollisionOf;
  const surface = under === "drawn" ? drawnSurface(world, campus.overrides.treads) : paving;
  const character = createCharacter(stairCollision, "red", undefined, surface);
  const { mesh, boots } = rig(character);
  const probe = solidProbe(campus.drawn);
  const result = { worst: -Infinity, at: "", runs: 0 };
  // Run is the sprint at two thirds of the stick; the clip is the sprint's.
  const forward = gait === "run" ? SPEED.run / PLAYER.sprintSpeed : 1;
  for (const way of campus.drawn.ways) {
    if (way.kind !== "steps") continue;
    for (const run of clearRuns(way, campus.drawn, probe)) {
      for (const points of [run, [...run].reverse()]) {
        let state = createPlayer(stairCollision, points[0]![0], points[0]![1]);
        character.reset(state);
        result.runs++;
        let frame = 0;
        for (const [tx, tz] of points.slice(1)) {
          for (let steps = 0; steps < 90 && Math.hypot(tx - state.position.x, tz - state.position.z) > 0.15; steps++) {
            const cameraYaw = Math.atan2(tx - state.position.x, -(tz - state.position.z));
            state = stepPlayer(state, { forward, right: 0, sprint: gait !== "walk", jump: false, cameraYaw }, stairCollision, world.bounds, FIXED_DT);
            character.step(state, FIXED_DT);
            character.update(state.position, state.facing, 1);
            if (++frame < 20 || frame % 2 || state.mode !== "ground") continue;
            character.object.updateMatrixWorld(true);
            const sink = sinkNow(mesh, boots, 2, state.position.y);
            if (sink > result.worst) {
              result.worst = sink;
              result.at = `way ${way.id} near ${state.position.x.toFixed(0)},${state.position.z.toFixed(0)}`;
            }
          }
        }
      }
    }
  }
  return result;
}

describe("boots stand on the drawn ground (ART-118)", () => {
  const gaits: Gait[] = ["idle", "walk", "run", "sprint"];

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

  it.each(["walk", "run", "sprint"] as const)("up and down every staircase, landings included, %s", (gait) => {
    const { worst, at, runs } = sweepStairs(gait, "drawn");
    console.log(`stairs ${gait}: worst sink ${(worst * 1000).toFixed(1)} mm (${at}) over ${runs} walks`);
    expect(runs).toBeGreaterThan(300);
    expect(worst).toBeLessThan(LIMIT);
  }, 600_000);

  it("fails when the avatar is told only of terrain and paving, not of the drawn treads", () => {
    const { worst, at } = sweepStairs("sprint", "paving");
    console.log(`control, sprint without drawn treads: ${(worst * 1000).toFixed(1)} mm (${at})`);
    expect(worst).toBeGreaterThan(LIMIT);
  }, 600_000);

  it("draws every collision tread within 5 mm: the mesh and the walked surface are one list", () => {
    campusOf ??= gameCampus(world);
    stairCollisionOf ??= new FootprintCollision(world, campusOf.overrides);
    const treads = campusOf.overrides.treads!;
    const walkedOn = stairCollisionOf;
    let checked = 0;
    const bad: string[] = [];
    for (const t of treads) {
      for (const [along, across] of [[0.5, 0], [0.3, 0.6], [0.7, -0.6]] as const) {
        const x = t.ax + (t.bx - t.ax) * along;
        const z = t.az + (t.bz - t.az) * along;
        const len = Math.hypot(t.bx - t.ax, t.bz - t.az);
        const px = x + ((t.bz - t.az) / len) * across * t.halfWidth;
        const pz = z - ((t.bx - t.ax) / len) * across * t.halfWidth;
        const top = drawn(px, pz);
        const walked = walkedOn.surfaceHeight(px, pz);
        if (Math.abs(top - walked) >= 0.005) bad.push(`${(top - walked).toFixed(4)} paving ${(paving(px, pz) - walkedOn.terrainHeight(px, pz)).toFixed(4)} at ${px.toFixed(1)},${pz.toFixed(1)}`);
        checked++;
      }
    }
    expect(bad).toEqual([]);
    expect(checked).toBeGreaterThan(5_000);
  });
});
