/**
 * Skiing and the ART-118 foot fix: with skis and poles on, no boot and no ski sinks more than 10 mm
 * under the drawn ground in any stance, on a steep paved slope (skis and boots) and on stair
 * treads (boots, and each ski's underside at its boot: a rigid ski cannot follow a stair).
 */
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { createPlayer, type PlayerState } from "../src/player/controller.ts";
import { createCharacter } from "../src/render/character/character.ts";
import { drawnSurface } from "../src/render/character/feet.ts";
import { gearBoxes } from "../src/render/character/skiGear.ts";
import type { SkiAction, SkiStance } from "../src/render/character/skiPose.ts";
import { stairTreads } from "../src/render/layers/ground/build.ts";
import { ribbonsOf } from "../src/render/layers/ground/ways.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";

const LIMIT = 0.01;
const DT = 1 / 60;
const STANCES: SkiStance[] = ["ready", "downhill", "tuck", "brake", "glide"];

let world: WorldData;
let collision: FootprintCollision;
let surface: ReturnType<typeof drawnSurface>;

beforeAll(async () => {
  world = await loadRealWorld();
  collision = new FootprintCollision(world, { replaced: new Set(), solids: [], treads: stairTreads(world, []) });
  surface = drawnSurface(world, stairTreads(world, []));
});

const drawn = (x: number, z: number, fromY: number): number =>
  Math.max(collision.surfaceHeight(x, z, fromY), surface(x, z));

/** Skis along a polyline in one stance; returns the deepest boot vertex and ski corner under the drawn ground. */
function sweep(points: [number, number][], stance: SkiStance, skiCorners: boolean): { boot: number; ski: number } {
  const character = createCharacter(collision, "red", undefined, surface);
  const mesh = character.object.getObjectByName("winter-student") as THREE.SkinnedMesh;
  const color = mesh.geometry.getAttribute("color");
  const ink = mesh.geometry.getAttribute("ink");
  const position = mesh.geometry.getAttribute("position");
  const wanted = ["#6b4129", "#201a1c"].map((hex) => new THREE.Color(hex));
  const boots: number[] = [];
  for (let i = 0; i < position.count; i++) {
    if (ink.getX(i) > 0.5 || position.getY(i) > 0.27) continue;
    if (wanted.some((c) => Math.abs(c.r - color.getX(i)) + Math.abs(c.g - color.getY(i)) + Math.abs(c.b - color.getZ(i)) < 1e-4)) boots.push(i);
  }
  expect(boots.length).toBeGreaterThan(40);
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
  const base = createPlayer(collision, points[0]![0], points[0]![1], 0);
  let state: PlayerState = base;
  let along = 0;
  const speed = 3;
  let boot = 0;
  let ski = 0;
  const v = new THREE.Vector3();
  const frames = Math.round((length * 2) / speed / DT);
  for (let frame = 0; frame < frames; frame++) {
    along += speed * DT;
    const here = at(along % length);
    const y = collision.surfaceHeight(here.x, here.z, state.position.y);
    state = { ...base, position: { x: here.x, y, z: here.z }, anim: "idle", facing: here.facing };
    // The ground's tilt along the skis, as the physics reports it.
    const dx = Math.sin(here.facing) * 0.7;
    const dz = -Math.cos(here.facing) * 0.7;
    const pitch = Math.atan2(collision.terrainHeight(here.x + dx, here.z + dz) - collision.terrainHeight(here.x - dx, here.z - dz), 1.4);
    const action: SkiAction = { stance, weight: 1, poleClock: (frame * DT) % 1.2, poleSide: frame % 120 < 60 ? 1 : -1, edge: 0, speed: 6, pitch };
    character.step(state, DT, undefined, undefined, undefined, undefined, action);
    character.update(state.position, here.facing, 1);
    character.object.updateMatrixWorld(true);
    if (frame < 30) continue;
    for (const i of boots) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      boot = Math.max(boot, drawn(v.x, v.z, y) - v.y);
    }
    const frameOf = character.skiGear();
    expect(frameOf).not.toBeNull();
    for (const box of gearBoxes(frameOf!)) {
      if (box.name !== "ski") continue;
      for (const [sx, sy, sz] of [[-1, -1, -1], [1, -1, -1], [-1, -1, 1], [1, -1, 1]] as const) {
        const cx = box.centre.x + box.axes[0].x * box.half.x * sx + box.axes[1].x * box.half.y * sy + box.axes[2].x * box.half.z * sz;
        const cy = box.centre.y + box.axes[0].y * box.half.x * sx + box.axes[1].y * box.half.y * sy + box.axes[2].y * box.half.z * sz;
        const cz = box.centre.z + box.axes[0].z * box.half.x * sx + box.axes[1].z * box.half.y * sy + box.axes[2].z * box.half.z * sz;
        if (skiCorners) ski = Math.max(ski, drawn(cx, cz, y) - cy);
      }
      if (!skiCorners) ski = Math.max(ski, drawn(box.centre.x, box.centre.z, y) - (box.centre.y - box.half.y));
    }
  }
  return { boot, ski };
}

function ways(match: (r: ReturnType<typeof ribbonsOf>[number]) => boolean): [number, number][][] {
  return ribbonsOf(world).filter(match).map((r) => {
    const out: [number, number][] = [];
    for (let i = 0; i < r.points.length; i += 2) out.push([r.points[i]!, r.points[i + 1]!]);
    return out;
  });
}

describe("boots and skis stand on the drawn ground (ART-118 with FEAT-222)", () => {
  it.each(STANCES)("a steep paved slope, %s", (stance) => {
    const path = ways((r) => r.surface === "pavers" && r.role === "sidewalk").find((p) => Math.hypot(p[0]![0] + 240.1, p[0]![1] + 53.1) < 1)!;
    expect(path).toBeDefined();
    const worst = sweep(path.slice(0, 2), stance, true);
    expect(worst.boot, "boot").toBeLessThan(LIMIT);
    expect(worst.ski, "ski corner").toBeLessThan(LIMIT);
  });

  it.each(STANCES)("stair treads, %s", (stance) => {
    const steps = ribbonsOf(world).filter((r) => r.role === "steps" && r.points.length >= 4);
    const treads = stairTreads(world, []);
    const best = steps
      .map((r) => ({ r, n: treads.filter((t) => Math.hypot((t.ax + t.bx) / 2 - r.points[0]!, (t.az + t.bz) / 2 - r.points[1]!) < 12).length }))
      .sort((a, b) => b.n - a.n)[0]!.r;
    const path: [number, number][] = [];
    for (let i = 0; i < best.points.length; i += 2) path.push([best.points[i]!, best.points[i + 1]!]);
    const worst = sweep(path, stance, false);
    expect(worst.boot, "boot").toBeLessThan(LIMIT);
    expect(worst.ski, "ski under the boot").toBeLessThan(LIMIT);
  });
});
