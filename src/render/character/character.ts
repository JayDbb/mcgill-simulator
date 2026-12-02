/** ART-109: the player's avatar. It follows `PlayerState` and never changes the simulation. */
import * as THREE from "three";
import type { PlayerState } from "../../player/controller.ts";
import type { Vec3, WorldCollision } from "../../world/types.ts";
import { OUTFITS, type OutfitName } from "./colorways.ts";
import { DEFAULT_LOOK, type LookOptions } from "./look.ts";
import { plantFeet, type SurfaceAt } from "./feet.ts";
import { buildFigure } from "./model.ts";
import { emoteFree, emoteSeat, withEmote, type EmoteAction } from "./emotePose.ts";
import { flightSeat, withFlight, type FlightAction } from "./flightPose.ts";
import { createAnimator, mixPose, stepAnimator, type PoseClip, type RideMotion, type SnowAction } from "./pose.ts";
import { createContactShadow } from "./shadow.ts";
import { skiFloor, type SkiGearFrame } from "./skiGear.ts";
import { skiSeat, withSki, type SkiAction } from "./skiPose.ts";

/** Read-only state for browser tests. */
export interface AvatarSnapshot {
  visible: boolean;
  /** The clip on screen. */
  clip: PoseClip;
  outfit: OutfitName;
  /** Body, top, hair and the other options (FEAT-205.2). */
  look: LookOptions;
  /** Names of the avatar's meshes, one draw call each. */
  meshes: string[];
  /** Capsule meshes anywhere in the scene: the old placeholder body. */
  capsules: number;
  /** False while only the contact shadow is drawn (first person). */
  body: boolean;
  /** The left thigh's forward angle as last drawn, in radians. */
  leftLeg: number;
}

/** How the bicycle sits under the rider. */
export interface Seat {
  pitch: number;
  roll: number;
  /** Metres the figure is raised, along the bike's own up axis, to rest on the saddle. */
  seat: number;
  /** Metres the figure is moved back along the bike, to sit where the saddle is. */
  back?: number;
  /** Radians about the figure's own length, before it is tipped: the bank of a flying figure. */
  twist?: number;
}

export interface Character {
  /** Add this to the scene; the caller owns its visibility. */
  object: THREE.Group;
  /** Call after every fixed simulation step, so one-step states are not missed. */
  step(state: PlayerState, dt: number, ride?: RideMotion, snow?: SnowAction, emote?: EmoteAction, flight?: FlightAction, ski?: SkiAction): void;
  /** Shows this state's pose at once, without a cross-fade: for a figure built mid-game. */
  reset(state: PlayerState, ride?: RideMotion): void;
  /** Where a mitt is in the world as last drawn, for what it holds. */
  hand(side: "L" | "R"): Vec3;
  /** Where the skis and poles go this frame, or null when not on skis (src/render/character/skiGear.ts). */
  skiGear(): SkiGearFrame | null;
  /** Call every rendered frame. `alpha` is the fraction of the way to the latest step. */
  update(feet: Vec3, facing: number, alpha: number, bike?: Seat): void;
  snapshot(): AvatarSnapshot;
  /**
   * Hides or shows the figure but not its contact shadow: the first-person view hides the body (you would
   * see the inside of your own head) and keeps the shadow on the ground.
   */
  showBody(visible: boolean): void;
}

/**
 * `look` is the FEAT-205.2 render hook: omitted, the avatar is drawn as it always was. `surface` is the
 * drawn ground there (feet.ts: terrain, paving, stair treads), so the boots stand on it.
 */
export function createCharacter(
  collision: WorldCollision, outfit: OutfitName, look: LookOptions = DEFAULT_LOOK, surface: SurfaceAt = () => -Infinity,
): Character {
  const object = new THREE.Group();
  object.name = "avatar";
  const figure = buildFigure(OUTFITS[outfit], look);
  const shadow = createContactShadow(collision);
  // It darkens in a building's shade like the ground around it. It casts only the contact
  // shadow: the sun's shadow map is far too coarse for a person.
  figure.mesh.receiveShadow = true;
  object.add(figure.mesh, shadow.mesh);
  let current = createAnimator();
  let previous = current;
  let leftLeg = current.pose.joints.legL[0];
  /** How an emote tips the figure, such as lying down; a bike or sled seat takes precedence. */
  let lying: Seat | undefined;
  /** The emote shown now, which may want the boots left as it poses them (sitting, lying). */
  let emoting: EmoteAction | undefined;
  const drawn = (x: number, z: number, fromY: number): number =>
    Math.max(collision.surfaceHeight(x, z, fromY), surface(x, z));
  /** The ski action of the last step, and where the figure was last drawn, for the skis and poles. */
  let skiing: SkiAction | undefined;
  let drawnAt = { feet: { x: 0, y: 0, z: 0 }, facing: 0, pitch: 0, roll: 0 };
  figure.apply(current.pose);
  const hand = (side: "L" | "R"): Vec3 => {
    object.updateMatrixWorld(true);
    const mitt = figure.mesh.getObjectByName(`elbow${side}`)!.localToWorld(new THREE.Vector3(side === "L" ? -0.01 : 0.01, -0.265, -0.005));
    return { x: mitt.x, y: mitt.y, z: mitt.z };
  };
  return {
    object,
    step(state, dt, ride, snow, emote, flight, ski) {
      previous = current;
      current = stepAnimator(current, state, dt, ride, snow);
      // An emote shows over a clip that leaves the limbs free (emotePose.ts).
      const shown = emoteFree(current.clip) ? emote : undefined;
      lying = emoteSeat(shown);
      emoting = shown;
      if (shown) current = { ...current, pose: withEmote(current.pose, shown) };
      // Flying lies the figure flat with its arms out (flightPose.ts), over any clip.
      if (flight) {
        lying = flightSeat(flight);
        current = { ...current, pose: withFlight(current.pose, flight) };
      }
      // Skis and poles the same way: over a clip that leaves the limbs free, never over a bike, sled or flight.
      skiing = emoteFree(current.clip) && ski && !shown && !flight ? ski : undefined;
      if (skiing) {
        current = { ...current, pose: withSki(current.pose, skiing) };
        lying = skiSeat(skiing);
      }
    },
    reset(state, ride) {
      // One long step finishes the cross-fade.
      current = { ...stepAnimator(createAnimator(), state, 1, ride), time: 0, airTime: 0 };
      previous = current;
      lying = undefined;
      skiing = undefined;
    },
    hand,
    showBody(visible) {
      figure.mesh.visible = visible;
    },
    skiGear() {
      if (!skiing) return null;
      return { ...drawnAt, hands: { L: hand("L"), R: hand("R") }, action: skiing, pose: mixPose(previous.pose, current.pose, 1) };
    },
    update(at, facing, alpha, ride) {
      const bike = ride ?? lying;
      // Rigid skis rest on the highest drawn ground under them (paving, a stair's tread), never in it.
      const feet = skiing ? { ...at, y: skiFloor(at, facing, bike?.pitch ?? 0, drawn) } : at;
      object.position.set(feet.x, feet.y, feet.z);
      object.rotation.y = -facing;
      let pose = mixPose(previous.pose, current.pose, Math.max(0, Math.min(1, alpha)));
      // On foot, the boots stand on the drawn ground. A sat or lying figure, and the bike and sled, keep their own.
      if (!bike && emoteFree(current.clip) && (!emoting || emoting.kind === "wave" || emoting.kind === "cheer")) {
        pose = plantFeet(figure, pose, object, drawn);
      }
      leftLeg = pose.joints.legL[0];
      figure.apply(pose);
      // The figure alone tilts with the bike; the contact shadow stays on the ground.
      figure.mesh.rotation.set(bike?.pitch ?? 0, bike?.twist ?? 0, bike?.roll ?? 0);
      figure.mesh.position.set(0, bike?.seat ?? 0, bike?.back ?? 0).applyEuler(figure.mesh.rotation);
      drawnAt = { feet: { ...feet }, facing, pitch: bike?.pitch ?? 0, roll: bike?.roll ?? 0 };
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
        look,
        meshes: object.children.filter((child) => (child as THREE.Mesh).isMesh).map((child) => child.name),
        capsules,
        body: figure.mesh.visible,
        leftLeg,
      };
    },
  };
}
