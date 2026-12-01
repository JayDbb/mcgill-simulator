/** The drawn rider against the things ridden: the real skeleton measured against the real meshes. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Activities } from "../src/activities/activities.ts";
import { SLED_SPOTS } from "../src/activities/spots.ts";
import { createActivityView } from "../src/activities/view.ts";
import { createSnowballs } from "../src/activities/snowball.ts";
import { OrbitCamera } from "../src/camera/orbit.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { bikeGeometry, createBikeMesh, syncBikeMesh, type BikePart } from "../src/life/bikeMesh.ts";
import { bikeMotion, createBike, type BikeState } from "../src/player/bike.ts";
import { createPlayer, type PlayerState } from "../src/player/controller.ts";
import { Input } from "../src/player/input.ts";
import { mountBike } from "../src/player/ride.ts";
import { BIKE_SEAT } from "../src/render/character/bikeFit.ts";
import { createCharacter, type Character } from "../src/render/character/character.ts";
import { JOINTS, type Joint } from "../src/render/character/pose.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const figureOf = (character: Character): THREE.SkinnedMesh => character.object.children[0] as THREE.SkinnedMesh;

/** The solid (not outline) vertices as posed, in world space, with the joint each follows. */
function skinned(character: Character): { joint: Joint; at: THREE.Vector3 }[] {
  const mesh = figureOf(character);
  character.object.updateMatrixWorld(true);
  mesh.skeleton.update();
  const position = mesh.geometry.getAttribute("position");
  const ink = mesh.geometry.getAttribute("ink");
  const bone = mesh.geometry.getAttribute("skinIndex");
  const out: { joint: Joint; at: THREE.Vector3 }[] = [];
  for (let i = 0; i < position.count; i++) {
    if (ink.getX(i) > 0.5) continue;
    const at = new THREE.Vector3().fromBufferAttribute(position, i);
    mesh.applyBoneTransform(i, at);
    out.push({ joint: JOINTS[bone.getX(i)]!, at: mesh.localToWorld(at) });
  }
  return out;
}

/** A point given from a joint, in that bone's own frame, in world space. */
function onBone(character: Character, joint: Joint, x: number, y: number, z: number): THREE.Vector3 {
  character.object.updateMatrixWorld(true);
  return figureOf(character).getObjectByName(joint)!.localToWorld(new THREE.Vector3(x, y, z));
}

describe("the rider on the sled", () => {
  /** The game's own sled ride on level snow, drawn as main.ts draws it. */
  function seated() {
    const spot = SLED_SPOTS[0]!;
    const world = flatWorld();
    world.bounds = { minX: -300, minZ: -300, maxX: 300, maxZ: 300 };
    const collision = new FootprintCollision(world);
    let player: PlayerState = createPlayer(collision, spot.x, spot.z, 0);
    const activities = new Activities({
      input: new Input(new EventTarget() as unknown as Window), collision, bounds: world.bounds, orbit: new OrbitCamera(),
      t: () => "", player: () => player, setPlayer: (state) => { player = state; },
      canAct: () => true, winter: () => true, reducedMotion: () => false, sledBlocked: () => false,
    });
    activities.pressSled();
    const character = createCharacter(collision, "red");
    for (let i = 0; i < 60; i++) {
      player = activities.stepRide(player, FIXED_DT) ?? player;
      character.step(player, FIXED_DT, activities.rideMotion());
    }
    character.update(player.position, player.facing, 1, activities.seat());
    const view = createActivityView(collision);
    view.sync({ winter: true, player: player.position, held: null, facing: player.facing, sled: activities.sledState(), snow: createSnowballs(), reducedMotion: true, time: 0 });
    const sled = view.root.getObjectByName("activity-sled")!;
    sled.updateMatrixWorld(true);
    const local = skinned(character).map(({ joint, at }) => ({ joint, at: sled.worldToLocal(at.clone()) }));
    return { character, local };
  }
  /** The deck's top, and where the upturned nose begins, in the sled's own frame. */
  const DECK = 0.235;
  const NOSE = -0.46;

  it("has its own clip", () => {
    expect(seated().character.snapshot().clip).toBe("sled");
  });

  it("goes through no part of the sled", () => {
    for (const { joint, at } of seated().local) {
      expect(at.y, `${joint} sinks into the deck at z ${at.z.toFixed(2)}`).toBeGreaterThan(DECK - 0.02);
      if (at.y < 0.4) expect(at.z, `${joint} runs into the nose`).toBeGreaterThan(NOSE - 0.02);
    }
  });

  it("rests its seat and both boots on the deck, within the sled's length", () => {
    const { local } = seated();
    for (const joints of [["spine", "legL", "legR"], ["footL"], ["footR"]] as const) {
      const part = local.filter(({ joint }) => (joints as readonly Joint[]).includes(joint));
      const lowest = part.reduce((low, v) => (v.at.y < low.at.y ? v : low));
      expect(lowest.at.y, joints[0]).toBeLessThan(DECK + 0.035);
      expect(lowest.at.z, joints[0]).toBeGreaterThan(NOSE);
      expect(lowest.at.z, joints[0]).toBeLessThan(0.58);
      expect(Math.abs(lowest.at.x), joints[0]).toBeLessThan(0.3);
    }
  });
});

describe("the rider on the bike", () => {
  const collision = new FootprintCollision(flatWorld());
  const { ranges } = bikeGeometry();

  /** The middle of the top face of a part of the drawn bike, in world space. */
  function part(mesh: THREE.Group, name: BikePart): { centre: THREE.Vector3; top: number } {
    mesh.updateMatrixWorld(true);
    const geometry = (mesh.children[0] as THREE.Mesh).geometry;
    const box = new THREE.Box3();
    const point = new THREE.Vector3();
    const { start, count } = ranges[name];
    for (let i = start; i < start + count; i++) box.expandByPoint(point.fromBufferAttribute(geometry.getAttribute("position"), i));
    return { centre: mesh.localToWorld(box.getCenter(new THREE.Vector3())), top: box.max.y };
  }

  function drawn(bike: BikeState, hop = false) {
    const parked = createBike(collision, 0, -1, 0);
    const mounted = mountBike(createPlayer(collision, 0, 0), parked)!.player;
    const state: PlayerState = {
      ...mounted, position: bike.position, facing: bike.yaw,
      mode: hop ? "air" : "ground", verticalSpeed: hop ? 3 : 0, ride: bikeMotion(bike),
    };
    const character = createCharacter(collision, "red");
    character.reset(state);
    character.update(state.position, state.facing, 1, { pitch: bike.pitch, roll: bike.roll, ...BIKE_SEAT });
    const mesh = createBikeMesh();
    syncBikeMesh(mesh, bike);
    return { character, mesh };
  }

  const phases = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
  const base = createBike(collision, 2, 3, 0.7);

  it.each([false, true])("keeps both boots on the pedals right round the crank (hop %s)", (hop) => {
    for (const pedalPhase of phases) {
      const { character, mesh } = drawn({ ...base, pedalPhase }, hop);
      for (const [foot, pedal] of [["footL", "leftPedal"], ["footR", "rightPedal"]] as const) {
        // The ball of the boot's sole.
        const sole = onBone(character, foot, 0, -0.1, -0.05);
        const { centre, top } = part(mesh, pedal);
        const where = `${foot} at ${pedalPhase.toFixed(2)}`;
        expect(Math.hypot(sole.x - centre.x, sole.z - centre.z), where).toBeLessThan(0.07);
        expect(Math.abs(sole.y - (mesh.position.y + top)), where).toBeLessThan(0.035);
      }
    }
  });

  it.each([-1, -0.5, 0, 0.5, 1])("keeps both mitts on the grips with the bars at %s", (steer) => {
    for (const hop of [false, true]) {
      const { character, mesh } = drawn({ ...base, steer }, hop);
      for (const [elbow, grip, side] of [["elbowL", "leftGrip", -1], ["elbowR", "rightGrip", 1]] as const) {
        const mitt = onBone(character, elbow, side * 0.01, -0.265, -0.005);
        expect(mitt.distanceTo(part(mesh, grip).centre), `${grip} hop ${hop}`).toBeLessThan(0.06);
      }
    }
  });

  it("holds grips that show beyond the rider's body", () => {
    const { mesh } = drawn(createBike(collision, 0, 0, 0));
    expect(part(mesh, "rightGrip").centre.x - part(mesh, "leftGrip").centre.x).toBeGreaterThan(0.52);
  });

  it("leans on a pitched and rolled bike without letting go", () => {
    const bike = { ...base, pitch: 0.2, roll: -0.35, pedalPhase: 2 };
    const { character, mesh } = drawn(bike);
    expect(onBone(character, "elbowR", 0.01, -0.265, -0.005).distanceTo(part(mesh, "rightGrip").centre)).toBeLessThan(0.07);
    expect(onBone(character, "footR", 0, -0.1, -0.05).distanceTo(part(mesh, "rightPedal").centre)).toBeLessThan(0.1);
  });
});
