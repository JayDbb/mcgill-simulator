/** ART-109: the player's avatar. It follows `PlayerState` and never changes the simulation. */
import * as THREE from "three";
import type { PlayerState } from "../../player/controller.ts";
import type { Vec3, WorldCollision } from "../../world/types.ts";
import { OUTFITS, type OutfitName } from "./colorways.ts";
import { buildFigure } from "./model.ts";
import { createAnimator, mixPose, stepAnimator, type PoseClip, type RideMotion } from "./pose.ts";
import { createContactShadow } from "./shadow.ts";

/** Read-only state for browser tests. */
export interface AvatarSnapshot {
  visible: boolean;
  /** The clip on screen. */
  clip: PoseClip;
  outfit: OutfitName;
  /** Names of the avatar's meshes, one draw call each. */
  meshes: string[];
  /** Capsule meshes anywhere in the scene: the old placeholder body. */
  capsules: number;
  /** The left thigh's forward angle as last drawn, in radians. */
  leftLeg: number;
}

/** How the bicycle sits under the rider. */
export interface Seat {
  pitch: number;
  roll: number;
  /** Metres the figure is raised, along the bike's own up axis, to rest on the saddle. */
  seat: number;
}

export interface Character {
  /** Add this to the scene; the caller owns its visibility. */
  object: THREE.Group;
  /** Call after every fixed simulation step, so one-step states are not missed. */
  step(state: PlayerState, dt: number, ride?: RideMotion): void;
  /** Shows this state's pose at once, without a cross-fade: for a figure built mid-game. */
  reset(state: PlayerState): void;
  /** Call every rendered frame. `alpha` is the fraction of the way to the latest step. */
  update(feet: Vec3, facing: number, alpha: number, bike?: Seat): void;
  snapshot(): AvatarSnapshot;
}

export function createCharacter(collision: WorldCollision, outfit: OutfitName): Character {
  const object = new THREE.Group();
  object.name = "avatar";
  const figure = buildFigure(OUTFITS[outfit]);
  const shadow = createContactShadow(collision);
  // It darkens in a building's shade like the ground around it. It casts only the contact
  // shadow: the sun's shadow map is far too coarse for a person.
  figure.mesh.receiveShadow = true;
  object.add(figure.mesh, shadow.mesh);
  let current = createAnimator();
  let previous = current;
  let leftLeg = current.pose.joints.legL[0];
  figure.apply(current.pose);
  return {
    object,
    step(state, dt, ride) {
      previous = current;
      current = stepAnimator(current, state, dt, ride);
    },
    reset(state) {
      // One long step finishes the cross-fade.
      current = { ...stepAnimator(createAnimator(), state, 1), time: 0, airTime: 0 };
      previous = current;
    },
    update(feet, facing, alpha, bike) {
      object.position.set(feet.x, feet.y, feet.z);
      object.rotation.y = -facing;
      const pose = mixPose(previous.pose, current.pose, Math.max(0, Math.min(1, alpha)));
      leftLeg = pose.joints.legL[0];
      figure.apply(pose);
      // The figure alone tilts with the bike; the contact shadow stays on the ground.
      figure.mesh.rotation.set(bike?.pitch ?? 0, 0, bike?.roll ?? 0);
      figure.mesh.position.set(0, bike?.seat ?? 0, 0).applyEuler(figure.mesh.rotation);
      shadow.update(feet, -facing);
    },
    snapshot() {
      let capsules = 0;
      (object.parent ?? object).traverse((child) => {
        if ((child as THREE.Mesh).geometry?.type === "CapsuleGeometry") capsules++;
      });
      return {
        visible: object.visible,
        clip: current.clip,
        outfit,
        meshes: object.children.filter((child) => (child as THREE.Mesh).isMesh).map((child) => child.name),
        capsules,
        leftLeg,
      };
    },
  };
}
