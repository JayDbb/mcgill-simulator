/**
 * The avatar's emote poses: a wave, a cheer, sitting in the snow and the snow angel. Plain numbers
 * like pose.ts, no rendering. `withEmote` lays one over the clip the avatar is playing, blended by
 * the action's `weight`, so getting in and out of a pose is a smooth cross-fade.
 *
 * Conventions are pose.ts's: the figure faces -z, a positive x turn swings a hanging limb forward,
 * and a positive z turn moves a hanging limb toward +x (the figure's right).
 */
import type { Seat } from "./character.ts";
import { mixPose, soleHeight, type Pose } from "./pose.ts";

export type EmoteKind = "wave" | "cheer" | "sit" | "angel";

export interface EmoteAction {
  kind: EmoteKind;
  /** Seconds since the emote began. */
  time: number;
  /** 0..1: how far the figure has gone from what it was doing into the pose. */
  weight: number;
  /** Reduced motion: hold the pose still, with no waving, bouncing or sweeping. */
  still?: boolean;
}

/** The snow angel's sweep: seconds per full sweep of the arms out and back. */
export const ANGEL_SWEEP_SECONDS = 2.4;
/** How far the arms and legs are spread when held still, and in the imprint (0..1 of a sweep). */
export const ANGEL_STILL_SPREAD = 0.85;
/** The body, lying on its back, rests on the snow this far above the figure's origin axis. */
const LIE_THICKNESS = 0.12;
const SNOW_SINK = 0.03;
/** Half the figure's length, from the boots to the top of the head. */
const HALF_LENGTH = 0.88;

const smooth = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

/** 0..1 for how wide the angel's limbs are `time` seconds in. */
export function angelSpread(time: number, still = false): number {
  if (still) return ANGEL_STILL_SPREAD;
  return 0.5 - 0.5 * Math.cos((time / ANGEL_SWEEP_SECONDS) * Math.PI * 2);
}

function target(base: Pose, action: EmoteAction): Pose {
  const pose = mixPose(base, base, 0);
  const j = pose.joints;
  const { time, still } = action;
  switch (action.kind) {
    case "wave": {
      // The right arm up and out, the forearm swinging side to side at the elbow.
      const wag = still ? 0 : Math.sin(time * Math.PI * 2 * 2.2);
      j.armR = [0.1, 0, 2.15];
      j.elbowR = [0.25, 0, 0.55 * wag];
      j.armL = [0.03, 0, -0.11];
      j.head[1] = 0.25;
      j.head[2] = 0.08;
      break;
    }
    case "cheer": {
      // Both arms thrown up, with a little hop between beats.
      const beat = still ? 0 : Math.abs(Math.sin(time * Math.PI * 1.7));
      j.armL = [0.1, 0, -2.75 - 0.1 * beat];
      j.armR = [0.1, 0, 2.75 + 0.1 * beat];
      j.elbowL = [0.15, 0, 0];
      j.elbowR = [0.15, 0, 0];
      j.head[0] = -0.2;
      j.spine[0] = 0.05;
      for (const side of ["L", "R"] as const) {
        j[`leg${side}`] = [0.15 * beat, 0, side === "L" ? -0.1 : 0.1];
        j[`knee${side}`] = [-0.2 * beat, 0, 0];
        j[`foot${side}`] = [0.05 * beat, 0, 0];
      }
      pose.lift = 0.14 * beat;
      break;
    }
    case "sit": {
      // On the snow, boots out in front, leaning back a little with the mitts beside the hips.
      for (const side of ["L", "R"] as const) {
        j[`leg${side}`] = [1.48, 0, side === "L" ? -0.14 : 0.14];
        j[`knee${side}`] = [0.04, 0, 0];
        j[`foot${side}`] = [-0.55, 0, 0];
      }
      j.armL = [-0.35, 0, -0.32];
      j.armR = [-0.35, 0, 0.32];
      j.elbowL = [0.2, 0, 0];
      j.elbowR = [0.2, 0, 0];
      j.spine[0] = 0.1;
      j.head[0] = -0.12;
      j.scarf[0] = -0.1;
      pose.lift = 0;
      // The hips sink until the boots rest on the snow, less a little that the snow gives way.
      pose.lift -= Math.min(soleHeight(pose, "L"), soleHeight(pose, "R")) + SNOW_SINK;
      break;
    }
    case "angel": {
      // Flat on the back (see `emoteSeat`), arms and legs sweeping out and in through the snow.
      const spread = angelSpread(time, still);
      for (const side of ["L", "R"] as const) {
        const sign = side === "L" ? -1 : 1;
        j[`arm${side}`] = [0, 0, sign * (0.12 + 2.7 * spread)];
        j[`elbow${side}`] = [0, 0, 0];
        j[`leg${side}`] = [0, 0, sign * (0.03 + 0.5 * spread)];
        j[`knee${side}`] = [0, 0, 0];
        j[`foot${side}`] = [0, 0, 0];
      }
      j.spine = [0, 0, 0];
      j.head = [0, 0, 0];
      j.scarf = [0, 0, 0];
      pose.lift = 0;
      break;
    }
  }
  return pose;
}

/** Lays the emote over a pose, leaving it as it was at zero weight. Pure: it returns a new pose. */
export function withEmote(base: Pose, action: EmoteAction | undefined): Pose {
  if (!action || action.weight <= 0) return base;
  return mixPose(base, target(base, action), smooth(action.weight));
}

/**
 * How the whole figure is tipped, for lying down: the angel falls back onto the snow with its head
 * behind the walker. Other emotes keep the figure upright (undefined).
 */
export function emoteSeat(action: EmoteAction | undefined): Seat | undefined {
  if (!action || action.kind !== "angel" || action.weight <= 0) return undefined;
  const w = smooth(action.weight);
  // Turned onto its back, the figure's z axis points up and its +z side (head end) lies behind.
  // `seat` moves it along the ground and `back` raises it, in the tipped figure's own axes.
  return { pitch: (Math.PI / 2) * w, roll: 0, seat: -HALF_LENGTH * w, back: -(LIE_THICKNESS - SNOW_SINK) * w };
}

/** Whether a clip leaves the arms and legs free for an emote: not hanging, climbing or riding. */
export function emoteFree(clip: string): boolean {
  return clip === "idle" || clip === "walk" || clip === "run" || clip === "land";
}
