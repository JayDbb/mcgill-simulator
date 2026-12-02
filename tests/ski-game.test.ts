/** Skiing as the game drives it: keys, prompts, the registry, the pose, the gear, the tracks and the map pins. */
import { describe, expect, it } from "vitest";
import { Activities } from "../src/activities/activities.ts";
import { skiFeature, sledFeature } from "../src/activities/features.ts";
import { drawWinterPin, pinLabelKey } from "../src/activities/mapPin.ts";
import { SKI } from "../src/activities/ski.ts";
import { SKI_SPOTS } from "../src/activities/skiSpots.ts";
import { activityEnglish, activityFrench } from "../src/activities/strings.ts";
import { OrbitCamera } from "../src/camera/orbit.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { FeatureRegistry } from "../src/features/registry.ts";
import { createPlayer, type PlayerState } from "../src/player/controller.ts";
import { ACTIONS, DEFAULT_BINDINGS, Input } from "../src/player/input.ts";
import { wheelsDown } from "../src/player/tread.ts";
import { clipPose, HIP_HEIGHT, soleHeight } from "../src/render/character/pose.ts";
import { gearBoxes } from "../src/render/character/skiGear.ts";
import { SKI_STACK, skiTarget, withSki, type SkiAction, type SkiStance } from "../src/render/character/skiPose.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { Building, WorldData } from "../src/world/types.ts";
import { box, flatWorld } from "./helpers.ts";

/** Like `flatWorld`, but 1.2 km across, so the real ski spots lie inside it. */
function bigWorld(heightAt: (x: number, z: number) => number, buildings: Building[] = []): WorldData {
  const world = flatWorld(buildings);
  const cellSize = 20;
  const cols = 61;
  const heights = new Float32Array(cols * cols);
  for (let r = 0; r < cols; r++) for (let c = 0; c < cols; c++) heights[r * cols + c] = heightAt(-600 + c * cellSize, -600 + r * cellSize);
  return {
    ...world,
    bounds: { minX: -600, minZ: -600, maxX: 600, maxZ: 600 },
    terrain: { minX: -600, minZ: -600, cellSize, cols, rows: cols, heights, synthetic: true },
  };
}

function key(target: EventTarget, type: "keydown" | "keyup", code: string): void {
  target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), { code, key: code, repeat: false }));
}

const downhill = SKI_SPOTS.find((s) => s.kind === "downhill")!;
const cross = SKI_SPOTS.find((s) => s.kind === "crossCountry")!;

function game(spot = downhill, slopeGrade = 0.12, shape?: (x: number, z: number) => number, buildings: Building[] = []) {
  const slope = shape ?? ((x: number, z: number): number =>
    -((x - spot.x) * Math.sin(spot.yaw) - (z - spot.z) * Math.cos(spot.yaw)) * slopeGrade);
  const world = bigWorld(slope, buildings);
  const collision = new FootprintCollision(world);
  const keys = new EventTarget();
  const input = new Input(keys as unknown as Window);
  const flags = { winter: true, canAct: true, dashing: false, reduced: false };
  let player: PlayerState = createPlayer(collision, spot.x + 1, spot.z, 0);
  const orbit = new OrbitCamera();
  const activities = new Activities({
    input, collision, bounds: world.bounds, orbit,
    t: (message) => activityEnglish[message],
    player: () => player,
    setPlayer: (state) => { player = state; },
    canAct: () => flags.canAct,
    winter: () => flags.winter,
    reducedMotion: () => flags.reduced,
    sledBlocked: () => flags.dashing,
  });
  const tick = (seconds: number): void => {
    for (let i = 0; i < seconds / FIXED_DT; i++) {
      player = activities.stepRide(player, FIXED_DT) ?? player;
      activities.stepSnow(player, FIXED_DT);
    }
  };
  const press = (code: string): void => { key(keys, "keydown", code); key(keys, "keyup", code); };
  return { activities, keys, flags, tick, press, orbit, player: () => player };
}

describe("skiing in the game", () => {
  it("has its own key, taken by nothing else", () => {
    expect(DEFAULT_BINDINGS.ski).toEqual(["Digit6"]);
    expect(ACTIONS.filter((other) => DEFAULT_BINDINGS[other].includes("Digit6"))).toEqual(["ski"]);
  });

  it("offers skis at a spot with the not-permission notice, only in winter", () => {
    const g = game();
    expect(g.activities.prompt()).toContain("put on the skis");
    expect(g.activities.prompt()).toContain("not permission to ski here");
    g.flags.winter = false;
    expect(g.activities.skiOffered()).toBe(false);
    expect(g.activities.pins()).toEqual([]);
    g.press("Digit6");
    expect(g.activities.riding).toBe(false);
  });

  it("puts the skis on, tucks down the slope, brakes to a stop and steps out", () => {
    const g = game();
    g.press("Digit6");
    expect(g.activities.skiState()).not.toBeNull();
    expect(g.activities.riding).toBe(true);
    expect(g.activities.snowOffered()).toBe(false);
    expect(g.activities.sledOffered()).toBe(false);
    expect(g.player().position.x).toBeCloseTo(downhill.x);
    expect(g.activities.skiAction()?.stance).toBe("ready");
    key(g.keys, "keydown", "KeyW");
    g.tick(5);
    expect(g.activities.skiAction()?.stance).toBe("tuck");
    key(g.keys, "keyup", "KeyW");
    expect(g.activities.skiState()!.speed).toBeGreaterThan(SKI.standSpeed);
    // Asked to stop at speed: it brakes first, and does not let the player out mid-run.
    g.press("KeyF");
    g.press("Digit6");
    expect(g.activities.riding).toBe(true);
    expect(g.activities.prompt()).toBe("Stopping…");
    g.tick(6);
    expect(g.activities.riding).toBe(false);
    expect(g.player().anim).toBe("idle");
    expect(g.player().mode).toBe("ground");
  });

  it("turns with A and D, and the camera follows unless motion is reduced", () => {
    const g = game();
    g.press("Digit6");
    g.orbit.yaw = 0;
    key(g.keys, "keydown", "KeyW");
    g.tick(1);
    key(g.keys, "keydown", "KeyD");
    g.tick(0.5);
    key(g.keys, "keyup", "KeyD");
    g.tick(1);
    expect(g.player().facing).toBeGreaterThan(downhill.yaw + 0.2);
    expect(g.orbit.yaw).toBeGreaterThan(0.5);
    const reduced = game();
    reduced.flags.reduced = true;
    reduced.press("Digit6");
    reduced.orbit.yaw = 0;
    key(reduced.keys, "keydown", "KeyW");
    reduced.tick(2);
    expect(reduced.orbit.yaw).toBe(0);
    expect(reduced.activities.skiAction()?.still).toBe(true);
    expect(reduced.activities.skiSpray()).toBeGreaterThanOrEqual(0);
  });

  it("leaves two ski tracks while moving, and none standing", () => {
    const g = game();
    g.press("Digit6");
    expect(wheelsDown(g.activities.treadSamples()!)).toBeNull();
    key(g.keys, "keydown", "KeyW");
    g.tick(2);
    const tracks = wheelsDown(g.activities.treadSamples()!)!;
    expect(tracks).toHaveLength(2);
    expect(Math.hypot(tracks[0]!.x - tracks[1]!.x, tracks[0]!.z - tracks[1]!.z)).toBeGreaterThan(0.1);
    g.flags.winter = false;
    g.tick(0.1);
    expect(g.activities.treadSamples()).toBeNull();
  });

  it("pushes with the poles on flat ground: taps count, and a held key pushes for you", () => {
    const g = game(cross, 0);
    expect(g.activities.skiOffered()).toBe(true);
    g.press("Digit6");
    for (let i = 0; i < 8; i++) {
      g.press("Space");
      g.tick(0.85);
    }
    const tapped = g.activities.skiState()!;
    expect(tapped.mode).toBe("crossCountry");
    expect(tapped.pushes).toBeGreaterThanOrEqual(7);
    expect(tapped.distance).toBeGreaterThan(10);
    expect(g.activities.skiAction()?.stance).toBe("glide");
    const held = game(cross, 0);
    held.press("Digit6");
    key(held.keys, "keydown", "KeyW");
    held.tick(10);
    expect(held.activities.skiState()!.pushes).toBeGreaterThanOrEqual(8);
    expect(held.activities.prompt()).toContain("steady beat");
  });

  it("goes through the feature registry: E puts the skis on and takes them off", () => {
    const g = game();
    const ctx = { inGame: true, playing: true, onFoot: true, season: "winter" as const, x: downhill.x, z: downhill.z, now: 0 };
    const registry = new FeatureRegistry({ context: () => ctx, language: () => "en" });
    // The sled is registered too: it must not claim a skier's E.
    registry.register(sledFeature(g.activities));
    const feature = registry.register(skiFeature(g.activities));
    expect(registry.listed().map((f) => f.id)).toEqual(["ski"]);
    expect(registry.contextAction()).toBe(true);
    expect(feature.isActive()).toBe(true);
    expect(registry.prompt()).toContain("steer");
    expect(registry.contextTarget()).toMatchObject({ stopping: true, feature: { id: "ski" } });
    registry.contextAction();
    g.tick(3);
    expect(feature.isActive()).toBe(false);
    registry.update(0.016);
  });

  it("falls at a wall and gets up on its feet, never trapped", () => {
    const g = game(downhill, 0.25);
    g.press("Digit6");
    key(g.keys, "keydown", "KeyW");
    // Over a long steep run it reaches the edge of the world at speed and falls, then is up again.
    g.tick(80);
    expect(g.activities.skiState()!.falls).toBeGreaterThanOrEqual(1);
    g.tick(3);
    expect(g.activities.skiState()!.fallen).toBe(0);
    key(g.keys, "keyup", "KeyW");
    g.press("Digit6");
    g.tick(5);
    expect(g.activities.riding).toBe(false);
  });

  it("gets going again after a fall on flat ground, by turning round and holding forward", () => {
    // A slope that levels out before a wall: it arrives fast, falls on the flat and is up facing away.
    const level = -110;
    const g = game(downhill, 0, (x) => -(Math.min(x, level) - downhill.x) * 0.2, [box("wall", -60, -140, -56, 40)]);
    g.press("Digit6");
    key(g.keys, "keydown", "KeyW");
    g.tick(25);
    expect(g.activities.skiState()!.falls).toBe(1);
    const wall = g.activities.skiState()!.position.x;
    g.tick(3);
    expect(g.activities.skiState()!.fallen).toBe(0);
    // Facing away from the wall on a level floor, the held forward key alone poles it along.
    const before = g.activities.skiState()!.distance;
    g.tick(8);
    expect(g.activities.skiState()!.position.x).toBeLessThan(wall - 5);
    expect(g.activities.skiState()!.distance).toBeGreaterThan(before + 5);
  });

  it("has both languages for the ski text, with the same placeholders", () => {
    for (const name of Object.keys(activityEnglish).filter((n) => n.startsWith("ski")) as (keyof typeof activityEnglish)[]) {
      const placeholders = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();
      expect(placeholders(activityFrench[name]), name).toEqual(placeholders(activityEnglish[name]));
    }
  });

  it("marks the spots on the maps with their own pin and label", () => {
    const calls: string[] = [];
    const ctx = new Proxy({}, { get: (_t, name) => (typeof name === "string" ? (...args: unknown[]) => calls.push(`${name}${args.length}`) : undefined), set: () => true }) as CanvasRenderingContext2D;
    drawWinterPin(ctx, { x: 0, z: 0, kind: "ski" }, 0, 0, 10);
    drawWinterPin(ctx, { x: 0, z: 0 }, 0, 0, 10);
    expect(calls.length).toBeGreaterThan(10);
    expect(pinLabelKey({ x: 0, z: 0, kind: "ski" })).toBe("skiPin");
    expect(pinLabelKey({ x: 0, z: 0, kind: "sled" })).toBe("sledPin");
    const g = game();
    expect(g.activities.pins().filter((p) => p.kind === "ski")).toHaveLength(SKI_SPOTS.length);
  });
});

const action = (stance: SkiStance, extra: Partial<SkiAction> = {}): SkiAction => ({
  stance, weight: 1, poleClock: 0.2, poleSide: 1, edge: 0, speed: 6, pitch: 0, ...extra,
});

describe("skiing poses and gear", () => {
  const stances: SkiStance[] = ["ready", "downhill", "tuck", "brake", "glide", "fall"];
  const idle = clipPose("idle", 0, 0);

  it("changes nothing at zero weight, and keeps the soles on the skis in every stance", () => {
    expect(withSki(idle, action("tuck", { weight: 0 }))).toBe(idle);
    expect(withSki(idle, undefined)).toBe(idle);
    for (const stance of stances) {
      const pose = skiTarget(action(stance), idle);
      const low = Math.min(soleHeight(pose, "L"), soleHeight(pose, "R"));
      expect(low, stance).toBeCloseTo(stance === "fall" ? -0.02 : SKI_STACK, 2);
      // Both boots stay within reach of the ground: no foot hangs in the air.
      expect(Math.abs(soleHeight(pose, "L") - soleHeight(pose, "R")), stance).toBeLessThan(stance === "glide" ? 0.2 : 0.05);
      for (const joint of Object.values(pose.joints)) for (const v of joint) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it("crouches lower in a tuck than upright, and swaps the pushing arm with the pole side", () => {
    const hip = (stance: SkiStance): number => HIP_HEIGHT + skiTarget(action(stance), idle).lift;
    expect(hip("tuck")).toBeLessThan(hip("downhill"));
    expect(hip("downhill")).toBeLessThan(hip("ready"));
    const right = skiTarget(action("glide", { poleSide: 1, poleClock: 0.3 }), idle).joints;
    const left = skiTarget(action("glide", { poleSide: -1, poleClock: 0.3 }), idle).joints;
    expect(right.armR[0]).toBeLessThan(right.armL[0]);
    expect(left.armL[0]).toBeLessThan(left.armR[0]);
  });

  it("holds still with reduced motion", () => {
    const a = skiTarget(action("glide", { still: true, poleClock: 0.1 }), idle).joints;
    const b = skiTarget(action("glide", { still: true, poleClock: 0.3 }), idle).joints;
    expect(a).toEqual(b);
  });

  it("draws skis flat under the boots and poles from the mitts to the snow", () => {
    const pose = skiTarget(action("downhill"), idle);
    const hands = { L: { x: -0.3, y: 1.0, z: 5 }, R: { x: 0.3, y: 1.0, z: 5 } };
    const boxes = gearBoxes({ feet: { x: 0, y: 2, z: 5 }, facing: 0, pitch: 0, roll: 0, hands, action: action("downhill"), pose });
    expect(boxes.filter((b) => b.name === "ski")).toHaveLength(2);
    expect(boxes.filter((b) => b.name === "pole")).toHaveLength(2);
    for (const ski of boxes.filter((b) => b.name === "ski")) {
      expect(ski.centre.y).toBeCloseTo(2 + 0.0125, 2);
      // Along the heading (north, -z), side by side.
      expect(Math.abs(ski.axes[2].z)).toBeCloseTo(1, 3);
    }
    const [skiL, skiR] = boxes.filter((b) => b.name === "ski") as [typeof boxes[0], typeof boxes[0]];
    expect(Math.abs(skiL.centre.x - skiR.centre.x)).toBeGreaterThan(0.15);
    for (const pole of boxes.filter((b) => b.name === "pole")) {
      const top = pole.centre.y + pole.axes[1].y * pole.half.y;
      const bottom = pole.centre.y - pole.axes[1].y * pole.half.y;
      expect(Math.max(top, bottom)).toBeCloseTo(1.0, 1);
      expect(Math.min(top, bottom)).toBeLessThan(0.1);
    }
  });
});
