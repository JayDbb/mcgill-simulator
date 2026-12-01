/** ART-109: the winter student's poses, outfits, shape and contact shadow. */
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createBike } from "../src/player/bike.ts";
import { createPlayer, PLAYER, stepPlayer, type AnimClip, type MoveIntent, type PlayerState } from "../src/player/controller.ts";
import { mountBike } from "../src/player/ride.ts";
import { createCharacter } from "../src/render/character/character.ts";
import { DEFAULT_OUTFIT, loadOutfit, OUTFIT_KEY, OUTFITS } from "../src/render/character/colorways.ts";
import { characterGeometry } from "../src/render/character/model.ts";
import {
  clipPose, createAnimator, HOLD, soleHeight, stepAnimator, type Animator, type PoseClip,
} from "../src/render/character/pose.ts";
import { createContactShadow, SHADOW, shadowStrength } from "../src/render/character/shadow.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { SweepHit, Vec3, WorldCollision } from "../src/world/types.ts";
import { flatWorld } from "./helpers.ts";

const idle: MoveIntent = { forward: 0, right: 0, sprint: false, jump: false, cameraYaw: 0 };
const bounds = { minX: -50, minZ: -50, maxX: 50, maxZ: 50 };

/** Open ground with one solid shape: everything past x = 1 stands `top` metres high. */
function stepWorld(top: number): WorldCollision {
  const height = (x: number) => (x >= 1 ? top : 0);
  return {
    terrainHeight: () => 0,
    surfaceHeight: (x, _z, fromY = 0) => (height(x) <= fromY + PLAYER.groundSnap + 1e-4 ? height(x) : 0),
    ceiling: () => null,
    sweepCapsule: (from: Vec3, to: Vec3): SweepHit[] =>
      to.x >= 1 && to.y < top - 1e-4 ? [{ t: 0, position: { ...from }, normal: { x: -1, y: 0, z: 0 } }] : [],
    raycast: () => null,
    waterAt: () => null,
  };
}

/** Steps the real controller and the animator together, as the game does. */
function play(intents: MoveIntent[], collision?: WorldCollision, start?: PlayerState) {
  const world = flatWorld();
  const solid = collision ?? new FootprintCollision(world);
  let state = start ?? createPlayer(solid, 0, 0);
  let animator = createAnimator();
  const frames: { state: PlayerState; animator: Animator }[] = [];
  for (const intent of intents) {
    state = stepPlayer(state, intent, solid, collision ? bounds : world.bounds, FIXED_DT);
    animator = stepAnimator(animator, state, FIXED_DT);
    frames.push({ state, animator });
  }
  return frames;
}

const repeat = (intent: Partial<MoveIntent>, count: number): MoveIntent[] =>
  Array.from({ length: count }, () => ({ ...idle, ...intent }));

/** The clips shown, with repeats removed. */
const sequence = (frames: ReturnType<typeof play>): PoseClip[] =>
  frames.map((f) => f.animator.clip).filter((clip, i, all) => clip !== all[i - 1]);

const route = (): MoveIntent[] => [
  ...repeat({}, 20), ...repeat({ forward: 1 }, 60), ...repeat({ forward: 1, sprint: true }, 60),
  ...repeat({ jump: true }, 1), ...repeat({}, 90),
];

describe("ART-109.3 poses follow the real player state", () => {
  it("shows idle, walk, run, jump, fall, land and idle on a real route", () => {
    expect(sequence(play(route()))).toEqual(["idle", "walk", "run", "jump", "fall", "land", "idle"]);
  });

  it("gives identical poses for identical inputs", () => {
    const first = play(route()).map((f) => f.animator);
    expect(play(route()).map((f) => f.animator)).toEqual(first);
  });

  it("does not change the player state it reads", () => {
    const [{ state }] = play(repeat({ forward: 1 }, 1)) as [ReturnType<typeof play>[number]];
    const copy = structuredClone(state);
    stepAnimator(createAnimator(), state, FIXED_DT);
    expect(state).toEqual(copy);
  });

  it("keeps the one-step climb state on screen long enough to be seen", () => {
    const frames = play(repeat({ right: 1 }, 90), stepWorld(0.9));
    expect(frames.filter((f) => f.state.anim === "climb")).toHaveLength(1);
    const shown = frames.filter((f) => f.animator.clip === "climb").length;
    expect(shown * FIXED_DT).toBeGreaterThanOrEqual(HOLD.climb - FIXED_DT);
    expect(shown * FIXED_DT).toBeLessThanOrEqual(HOLD.climb + 2 * FIXED_DT + 1e-9);
    expect(frames.at(-1)!.animator.clip).toBe("walk");
  });

  it("walks off a small drop without flashing the fall or landing poses", () => {
    // Start on a ledge just higher than the ground snap and walk back off it.
    const ledge = stepWorld(0.35);
    const start = { ...createPlayer(ledge, 0, 0), position: { x: 1.2, y: 0.35, z: 0 } };
    const frames = play(repeat({ right: -1 }, 40), ledge, start);
    expect(frames.some((f) => f.state.mode === "air")).toBe(true);
    expect(sequence(frames)).toEqual(["walk"]);
  });

  it("falls and lands from a drop long enough to see", () => {
    const ledge = stepWorld(1.5);
    const start = { ...createPlayer(ledge, 0, 0), position: { x: 1.2, y: 1.5, z: 0 } };
    expect(sequence(play(repeat({ right: -1 }, 60), ledge, start))).toEqual(["walk", "fall", "land", "walk"]);
  });

  it("sits on the bike from the ride contract and pedals only while it moves", () => {
    const collision = new FootprintCollision(flatWorld());
    const mounted = mountBike(createPlayer(collision, 0, 0), createBike(collision, 0, -1, 0))!.player;
    let animator = stepAnimator(createAnimator(), mounted, FIXED_DT);
    expect(animator.clip).toBe("bike");
    for (let i = 0; i < 30; i++) animator = stepAnimator(animator, mounted, FIXED_DT);
    expect(animator.phase).toBe(0);
    const ridden = { ...mounted, position: { ...mounted.position, z: mounted.position.z - 0.1 } };
    expect(stepAnimator(animator, ridden, FIXED_DT).phase).toBeGreaterThan(0);
  });

  it("does not spin the legs after a teleport", () => {
    const frames = play(repeat({ forward: 1 }, 20));
    const { animator, state } = frames.at(-1)!;
    const far = { ...state, position: { ...state.position, x: state.position.x + 200 } };
    expect(stepAnimator(animator, far, FIXED_DT).phase).toBe(animator.phase);
  });

  it("swings opposite legs and arms, and sprints with longer strides than it walks", () => {
    for (const clip of ["walk", "run"] as const) {
      const { joints } = clipPose(clip, 0, Math.PI / 2);
      expect(joints.legL[0]).toBeGreaterThan(joints.legR[0]);
      expect(joints.armL[0]).toBeLessThan(joints.armR[0]);
    }
    const spread = (clip: "walk" | "run") => {
      const { joints } = clipPose(clip, 0, Math.PI / 2);
      return joints.legL[0] - joints.legR[0];
    };
    expect(spread("run")).toBeGreaterThan(spread("walk") + 0.4);
    expect(clipPose("run", 0, 0).joints.spine[0]).toBeLessThan(clipPose("walk", 0, 0).joints.spine[0]);
  });

  it("keeps a boot on the ground while standing, walking and landing", () => {
    for (const clip of ["idle", "walk", "land"] as const) {
      for (let phase = 0; phase < Math.PI * 2; phase += Math.PI / 8) {
        const pose = clipPose(clip, clip === "idle" ? phase : 0, phase);
        const lowest = Math.min(soleHeight(pose, "L"), soleHeight(pose, "R"));
        expect(Math.abs(lowest), `${clip} at ${phase.toFixed(2)}`).toBeLessThan(0.015);
      }
    }
    for (let phase = 0; phase < Math.PI * 2; phase += Math.PI / 8) {
      const pose = clipPose("run", 0, phase);
      expect(Math.min(soleHeight(pose, "L"), soleHeight(pose, "R"))).toBeGreaterThan(-1e-9);
    }
  });

  it("has a different pose for every clip", () => {
    const clips: AnimClip[] = ["idle", "walk", "run", "jump", "fall", "climb", "land", "bike"];
    const poses = new Set(clips.map((clip) => JSON.stringify(clipPose(clip, 0.1, 1))));
    expect(poses.size).toBe(clips.length);
  });
});

describe("ART-109.2 outfit and shape", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("saves a valid coat from the query and ignores an unknown one", () => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    });
    expect(loadOutfit(null)).toBe(DEFAULT_OUTFIT);
    expect(loadOutfit("teal")).toBe("teal");
    expect(loadOutfit(null)).toBe("teal");
    expect(loadOutfit("toString")).toBe("teal");
    saved.set(OUTFIT_KEY, "no-such-coat");
    expect(loadOutfit(null)).toBe(DEFAULT_OUTFIT);
  });

  it("still applies the query when storage is blocked", () => {
    const blocked = () => { throw new Error("blocked"); };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(loadOutfit("violet")).toBe("violet");
    expect(loadOutfit(null)).toBe(DEFAULT_OUTFIT);
  });

  it("stands within the unchanged collision capsule", () => {
    for (const outfit of Object.values(OUTFITS)) {
      const geometry = characterGeometry(outfit);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      // The outline reaches a little below the soles.
      expect(min.y).toBeGreaterThan(-0.02);
      expect(max.y).toBeGreaterThan(1.7);
      expect(max.y).toBeLessThanOrEqual(PLAYER.height + 0.001);
      for (const side of [min.x, max.x, min.z, max.z]) expect(Math.abs(side)).toBeLessThanOrEqual(PLAYER.radius);
      expect(geometry.getAttribute("position").count / 3).toBeLessThan(4000);
    }
    expect(PLAYER).toMatchObject({ radius: 0.35, height: 1.75 });
  });

  it("is one skinned mesh and a shadow, with no capsule", () => {
    const scene = new THREE.Scene();
    const character = createCharacter(new FootprintCollision(flatWorld()), "red");
    scene.add(character.object);
    expect(character.snapshot()).toMatchObject({ meshes: ["winter-student", "contact-shadow"], capsules: 0, clip: "idle" });
    expect(character.object.children[0]).toBeInstanceOf(THREE.SkinnedMesh);
    const shadow = character.object.children[1] as THREE.Mesh;
    // Transparent and two-sided would be drawn twice.
    expect((shadow.material as THREE.Material).side).toBe(THREE.FrontSide);
    const index = shadow.geometry.getIndex()!;
    character.update({ x: 0, y: 0, z: 0 }, 0, 1);
    const positions = shadow.geometry.getAttribute("position");
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(positions, index.getX(i + k)));
      expect(b!.sub(a!).cross(c!.sub(a!)).y).toBeGreaterThan(0);
    }
  });
});

describe("ART-109.4 contact shadow", () => {
  it("fades as the player rises", () => {
    expect(shadowStrength(0)).toBe(1);
    expect(shadowStrength(1)).toBeLessThan(1);
    expect(shadowStrength(SHADOW.fadeHeight)).toBe(0);
    expect(shadowStrength(-0.1)).toBe(1);
  });

  it("stays on the ground under a jumping player and follows a slope in any heading", () => {
    const slope: WorldCollision = { ...stepWorld(0), surfaceHeight: (x) => 0.2 * x };
    const shadow = createContactShadow(slope);
    for (const heading of [0, 1.3, -2.4]) {
      const feet = { x: 2, y: 0.4 + 1, z: 3 };
      shadow.update(feet, heading);
      const positions = shadow.mesh.geometry.getAttribute("position");
      for (let i = 0; i < positions.count; i++) {
        const local = new THREE.Vector3().fromBufferAttribute(positions, i);
        const world = local.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), heading).add(new THREE.Vector3(feet.x, feet.y, feet.z));
        expect(world.y).toBeCloseTo(0.2 * world.x + SHADOW.lift, 5);
      }
    }
  });

  it("does not stretch down a ledge beside the player", () => {
    const shadow = createContactShadow(stepWorld(-3));
    shadow.update({ x: 0.9, y: 0, z: 0 }, 0);
    const positions = shadow.mesh.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++) expect(positions.getY(i)).toBeCloseTo(SHADOW.lift, 5);
  });
});
