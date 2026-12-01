/** ART-109.3: poses for the ledge hang and the bicycle, driven by the real movement state. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createBikeMesh, syncBikeMesh } from "../src/life/bikeMesh.ts";
import { BIKE, createBike, stepBike, type BikeIntent, type BikeState } from "../src/player/bike.ts";
import { createPlayer, PLAYER, stepPlayer, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { mountBike } from "../src/player/ride.ts";
import { createCharacter } from "../src/render/character/character.ts";
import { OUTFITS } from "../src/render/character/colorways.ts";
import { buildFigure } from "../src/render/character/model.ts";
import {
  clipPose, createAnimator, stepAnimator, type Animator, type Pose, type RideMotion,
} from "../src/render/character/pose.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { SweepHit, Vec3, WorldCollision } from "../src/world/types.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: Math.PI / 2 };
const bounds = { minX: -50, minZ: -50, maxX: 50, maxZ: 50 };

/** Everything east of x = 1 stands 1.9 m high: too tall to vault, low enough to hang from. */
const LIP = 1.9;
const cliff: WorldCollision = {
  terrainHeight: () => 0,
  surfaceHeight: (x, _z, fromY = 0) => (x >= 1 && LIP <= fromY + PLAYER.height ? LIP : 0),
  ceiling: () => null,
  sweepCapsule: (from: Vec3, to: Vec3, radius: number): SweepHit[] =>
    to.x + radius >= 1 && to.y < LIP - 1e-4
      ? [{ t: 0, position: { ...from }, normal: { x: -1, y: 0, z: 0 } }]
      : [],
  raycast: () => null,
  waterAt: () => null,
};

/** The real controller and animator: jump at the cliff, hang, then `after`. */
function hangThen(after: MoveIntent[]) {
  let state: PlayerState = createPlayer(cliff, 0.55, 0, Math.PI / 2);
  let animator = createAnimator();
  const step = (intent: MoveIntent) => {
    state = stepPlayer(state, intent, cliff, bounds, FIXED_DT, { ledgeGrab: true });
    animator = stepAnimator(animator, state, FIXED_DT);
    return { state, animator };
  };
  step({ ...idle, jump: true, forward: 1 });
  for (let i = 0; i < 90 && state.mode !== "hang"; i++) step({ ...idle, forward: 1 });
  expect(state.mode).toBe("hang");
  for (let i = 0; i < 90; i++) step(idle);
  const hung = { state, animator };
  return { hung, frames: after.map(step) };
}

/** Where a mitt ends up, from the real skeleton, relative to the feet. */
function mitt(pose: Pose, side: "L" | "R"): THREE.Vector3 {
  const figure = buildFigure(OUTFITS.red);
  figure.apply(pose);
  figure.mesh.updateMatrixWorld(true);
  return figure.mesh.getObjectByName(`elbow${side}`)!.localToWorld(new THREE.Vector3(0, -0.265, 0));
}

describe("ART-109.3 ledge hang and mount", () => {
  it("shows a hang pose for as long as the player hangs", () => {
    const { hung } = hangThen([]);
    expect(hung.state.mode).toBe("hang");
    expect(hung.animator.clip).toBe("hang");
  });

  it("keeps both mitts on the lip while hanging", () => {
    const { hung } = hangThen([]);
    const lip = LIP - hung.state.position.y;
    for (const side of ["L", "R"] as const) {
      const hand = mitt(hung.animator.pose, side);
      expect(Math.abs(hand.y - lip), `${side} height`).toBeLessThan(0.08);
      // Forward is -z: out to the wall, which is at least the capsule radius away.
      expect(-hand.z, `${side} reach`).toBeGreaterThan(0.28);
      expect(-hand.z, `${side} reach`).toBeLessThan(0.42);
    }
  });

  it("climbs when the player mounts the lip", () => {
    const { frames } = hangThen([{ ...idle, jump: true }]);
    expect(frames[0]!.animator.clip).toBe("climb");
  });

  it("falls at once when the player lets go", () => {
    const { frames } = hangThen([{ ...idle, releaseLedge: true }]);
    expect(frames[0]!.animator.clip).toBe("fall");
  });
});

/** Rides the real bike as main.ts does and returns each animator frame. */
function ride(intents: BikeIntent[]) {
  const world = flatWorld();
  const collision = new FootprintCollision(world);
  let bike: BikeState = createBike(collision, 0, 0, 0);
  let state = mountBike(createPlayer(collision, 0, 0), bike)!.player;
  let animator = createAnimator();
  return intents.map((intent) => {
    bike = stepBike(bike, intent, collision, world.bounds, FIXED_DT);
    state = {
      ...state, position: { ...bike.position }, facing: bike.yaw, verticalSpeed: bike.verticalSpeed,
      mode: bike.mode, anim: "bike",
    };
    const motion: RideMotion = { speed: bike.speed, drive: intent.drive };
    animator = stepAnimator(animator, state, FIXED_DT, motion);
    return { bike, animator };
  });
}

const drive = (value: number, count: number, hop = false): BikeIntent[] =>
  Array.from({ length: count }, () => ({ drive: value, steer: 0, hop }));

/** Whether the pedals turned between each pair of frames in a slice. */
const turned = (frames: { animator: Animator }[]) =>
  frames.slice(1).map((f, i) => f.animator.phase !== frames[i]!.animator.phase);

describe("ART-109.3 bike poses follow the bike", () => {
  it("pedals while driving and holds the pedals while coasting or braking", () => {
    const frames = ride([...drive(1, 90), ...drive(0, 30), ...drive(-1, 10)]);
    expect(turned(frames.slice(1, 90)).every(Boolean)).toBe(true);
    expect(frames.at(-1)!.bike.speed).toBeGreaterThan(1);
    expect(turned(frames.slice(90)).some(Boolean)).toBe(false);
  });

  it("does not pedal while rolling backwards", () => {
    const frames = ride(drive(-1, 60));
    expect(frames.at(-1)!.bike.speed).toBeLessThan(-1);
    expect(turned(frames).some(Boolean)).toBe(false);
  });

  it("stands on the pedals for a hop and sits again after landing", () => {
    const frames = ride([...drive(1, 60), ...drive(1, 1, true), ...drive(1, 90)]);
    expect(frames[62]!.bike.mode).toBe("air");
    expect(frames[62]!.animator.clip).toBe("hop");
    expect(frames.at(-1)!.bike.mode).toBe("ground");
    expect(frames.at(-1)!.animator.clip).toBe("bike");
    const seated = clipPose("bike", 0, 1);
    const standing = clipPose("hop", 0, 1);
    expect(standing.lift).toBeGreaterThan(seated.lift + 0.05);
    expect(standing.joints.kneeL[0]).toBeGreaterThan(seated.joints.kneeL[0]);
  });
});

/** A world point of an object, given in its local frame. */
function at(object: THREE.Object3D, x: number, y: number, z: number): THREE.Vector3 {
  object.updateWorldMatrix(true, false);
  return object.localToWorld(new THREE.Vector3(x, y, z));
}

describe("ART-109.3 the rider stays on the bike", () => {
  const collision = new FootprintCollision(flatWorld());

  it("raises the bike's front on a slope whichever way it heads", () => {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const mesh = createBikeMesh();
      syncBikeMesh(mesh, { ...createBike(collision, 0, 0, yaw), pitch: 0.3 });
      const front = at(mesh, 0, 0, -BIKE.wheelBase / 2);
      const rear = at(mesh, 0, 0, BIKE.wheelBase / 2);
      expect(front.y - rear.y, `yaw ${yaw.toFixed(2)}`).toBeCloseTo(BIKE.wheelBase * Math.sin(0.3), 5);
    }
  });

  it("leans and pitches the rider with the bike while the shadow stays level", () => {
    const bike = { ...createBike(collision, 3, 4, 1.2), pitch: 0.25, roll: -0.4 };
    const mesh = createBikeMesh();
    syncBikeMesh(mesh, bike);
    const character = createCharacter(collision, "red");
    character.update(bike.position, bike.yaw, 1, { pitch: bike.pitch, roll: bike.roll, seat: 0.1 });
    const [figure, shadow] = character.object.children as [THREE.Object3D, THREE.Object3D];
    // The same point of the bike, seen from the figure (raised by the seat) and from the bike.
    expect(at(figure, 0, 0.8, 0.15).distanceTo(at(mesh, 0, 0.9, 0.15))).toBeLessThan(1e-6);
    expect(at(shadow, 0, 1, 0).sub(at(shadow, 0, 0, 0)).y).toBeCloseTo(1, 6);
    character.update(bike.position, bike.yaw, 1);
    expect(at(figure, 0, 1, 0).distanceTo(new THREE.Vector3(3, bike.position.y + 1, 4))).toBeLessThan(1e-6);
  });

  it("shows the given state at once, for a figure rebuilt while the game is paused", () => {
    const mounted = mountBike(createPlayer(collision, 0, 0), createBike(collision, 0, -1, 0))!.player;
    const character = createCharacter(collision, "teal");
    character.reset(mounted);
    character.update(mounted.position, mounted.facing, 0);
    expect(character.snapshot().clip).toBe("bike");
    expect(character.snapshot().leftLeg).toBeCloseTo(clipPose("bike", 0, 0, 0).joints.legL[0], 6);
  });
});
