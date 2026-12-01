/**
 * ART-109.3: the character's animation, as plain numbers with no rendering.
 * It reads the simulation's `PlayerState` (and the bicycle's motion) and advances once per fixed
 * simulation step, so equal inputs always give equal poses.
 *
 * The model faces -z. A positive x rotation swings a hanging limb forward and tips the torso
 * backward. A positive z rotation moves a hanging limb toward +x, the character's right.
 */
import type { AnimClip, PlayerState } from "../../player/controller.ts";

/** Leg segment lengths in metres. They add up to the hip height of the standing figure. */
export const LEG = { thigh: 0.4, shin: 0.36, ankle: 0.1 } as const;
export const HIP_HEIGHT = LEG.thigh + LEG.shin + LEG.ankle;

export const JOINTS = [
  "hips", "spine", "head", "scarf",
  "armL", "elbowL", "armR", "elbowR",
  "legL", "kneeL", "footL", "legR", "kneeR", "footR",
] as const;
export type Joint = (typeof JOINTS)[number];
type Angles = [x: number, y: number, z: number];

/** The simulation's clips, plus the ledge hang and the bicycle hop, which show in `mode`. */
export type PoseClip = AnimClip | "hang" | "hop";

/** What the bicycle is doing, which `PlayerState` does not carry. */
export interface RideMotion {
  /** Signed metres per second; negative is rolling backwards. */
  speed: number;
  /** The throttle, -1..1. */
  drive: number;
}

export interface Pose {
  /** Hip offset from standing height, in metres. */
  lift: number;
  joints: Record<Joint, Angles>;
}

/** Metres travelled in one full cycle (two steps, or one turn of the pedals). */
export const STRIDE = { walk: 1.7, run: 2.8, bike: 4 } as const;
/** Metres per second at which each gait is drawn at full size. */
const FULL_SPEED = { walk: 3.2, run: 7, bike: 5 } as const;
/** Seconds a clip stays on screen. The simulation reports climbing and landing for one step only. */
export const HOLD = { climb: 0.45, land: 0.16 } as const;
/** Airtime before a drop shows the falling pose: about 0.5 m, so stair edges and curbs do not. */
export const FALL_DELAY = 0.24;
const BLEND_SECONDS = 0.14;
/** A longer move than this in one step is a teleport, not a stride. */
const TELEPORT = 1;

export interface Animator {
  /** The clip on screen. */
  clip: PoseClip;
  /** Seconds since this clip started. */
  time: number;
  /** Gait or pedal angle in radians, advanced by distance travelled. */
  phase: number;
  /** Seconds the simulation has reported being airborne. */
  airTime: number;
  /** 0..1 progress of the cross-fade from `from`. */
  blend: number;
  from: Pose;
  pose: Pose;
  last: { x: number; z: number } | null;
}

function blank(): Pose {
  const joints = {} as Record<Joint, Angles>;
  for (const joint of JOINTS) joints[joint] = [0, 0, 0];
  return { lift: 0, joints };
}

export function mixPose(a: Pose, b: Pose, t: number): Pose {
  const out = blank();
  out.lift = a.lift + (b.lift - a.lift) * t;
  for (const joint of JOINTS) {
    for (let i = 0; i < 3; i++) out.joints[joint][i] = a.joints[joint][i]! + (b.joints[joint][i]! - a.joints[joint][i]!) * t;
  }
  return out;
}

/** Height of a boot's sole above the player's feet position. */
export function soleHeight(pose: Pose, side: "L" | "R"): number {
  const thigh = pose.joints[`leg${side}`][0];
  const shin = thigh + pose.joints[`knee${side}`][0];
  return HIP_HEIGHT + pose.lift - LEG.thigh * Math.cos(thigh) - LEG.shin * Math.cos(shin) - LEG.ankle;
}

/** Lower or raise the hips until the lower boot stands on the ground, plus any `flight`. */
function ground(pose: Pose, flight = 0): void {
  pose.lift -= Math.min(soleHeight(pose, "L"), soleHeight(pose, "R"));
  pose.lift += flight;
}

function leg(pose: Pose, side: "L" | "R", thigh: number, knee: number, level = 1): void {
  pose.joints[`leg${side}`][0] = thigh;
  pose.joints[`knee${side}`][0] = knee;
  // Turn the ankle back so the sole stays near level.
  pose.joints[`foot${side}`][0] = -(thigh + knee) * level;
}

/** `splay` is outward for both arms. */
function arm(pose: Pose, side: "L" | "R", swing: number, elbow: number, splay: number): void {
  pose.joints[`arm${side}`] = [swing, 0, side === "L" ? -splay : splay];
  pose.joints[`elbow${side}`][0] = elbow;
}

/**
 * The pose a clip asks for, before cross-fading.
 * `stride` is 0..1: how fast the player really moves compared with the gait's full speed.
 */
export function clipPose(clip: PoseClip, time: number, phase: number, stride = 1): Pose {
  const pose = blank();
  const j = pose.joints;
  const sin = Math.sin(phase);
  const cos = Math.cos(phase);
  switch (clip) {
    case "idle": {
      const breath = Math.sin((time * Math.PI * 2) / 3.6);
      j.spine[0] = 0.015 * breath;
      j.head[1] = 0.22 * Math.sin((time * Math.PI * 2) / 9);
      j.scarf[0] = -0.04 - 0.02 * breath;
      for (const side of ["L", "R"] as const) {
        arm(pose, side, 0.03, 0.12, 0.11 + 0.015 * breath);
        leg(pose, side, 0, 0);
      }
      j.legL[2] = -0.035;
      j.legR[2] = 0.035;
      ground(pose);
      pose.lift += 0.006 * (breath - 1);
      break;
    }
    case "walk": {
      const swing = 0.52 * stride;
      // A knee bends while its leg swings forward and is nearly straight while it carries weight.
      leg(pose, "L", swing * sin, -0.08 - 0.95 * stride * Math.max(0, cos) ** 2, 0.8);
      leg(pose, "R", -swing * sin, -0.08 - 0.95 * stride * Math.max(0, -cos) ** 2, 0.8);
      arm(pose, "L", -0.55 * stride * sin, 0.3 + 0.2 * stride * Math.max(0, -sin), 0.13);
      arm(pose, "R", 0.55 * stride * sin, 0.3 + 0.2 * stride * Math.max(0, sin), 0.13);
      j.spine = [-0.06, -0.09 * stride * sin, 0];
      j.head[1] = 0.07 * stride * sin;
      j.scarf[0] = -0.12 * stride - 0.05 * stride * Math.sin(2 * phase);
      ground(pose);
      break;
    }
    case "run": {
      leg(pose, "L", 0.2 + 0.85 * stride * sin, -0.35 - 1.45 * stride * Math.max(0, cos), 0.5);
      leg(pose, "R", 0.2 - 0.85 * stride * sin, -0.35 - 1.45 * stride * Math.max(0, -cos), 0.5);
      arm(pose, "L", -1.05 * stride * sin, 1.5, 0.2);
      arm(pose, "R", 1.05 * stride * sin, 1.5, 0.2);
      j.spine = [-0.28, -0.16 * stride * sin, 0];
      j.head = [0.18, 0.12 * stride * sin, 0];
      j.scarf[0] = -0.85 - 0.18 * Math.sin(2 * phase);
      // Both boots leave the ground between steps.
      ground(pose, 0.07 * stride * sin * sin);
      break;
    }
    case "jump": {
      leg(pose, "L", 0.95, -1.5, 0.3);
      leg(pose, "R", -0.2, -0.75, 0.2);
      arm(pose, "L", 1.9, 0.45, 0.55);
      arm(pose, "R", -0.5, 0.6, 0.75);
      j.spine[0] = -0.1;
      j.head[0] = 0.08;
      j.scarf[0] = -0.35;
      pose.lift = 0.02;
      break;
    }
    case "fall": {
      const flail = Math.sin(time * 9);
      leg(pose, "L", 0.45, -0.7, 0.4);
      leg(pose, "R", 0.05, -0.35, 0.4);
      j.legL[2] = -0.1;
      j.legR[2] = 0.1;
      arm(pose, "L", 0.35 + 0.15 * flail, 0.45, 1.25);
      arm(pose, "R", 0.35 - 0.15 * flail, 0.45, 1.25);
      j.spine[0] = -0.04;
      j.head[0] = -0.2;
      j.scarf[0] = -1.9 - 0.12 * flail;
      break;
    }
    case "land": {
      leg(pose, "L", 0.85, -1.5);
      leg(pose, "R", 0.65, -1.3);
      arm(pose, "L", 0.55, 0.6, 0.55);
      arm(pose, "R", 0.55, 0.6, 0.55);
      j.spine[0] = -0.42;
      j.head[0] = 0.25;
      j.scarf[0] = -0.5;
      ground(pose);
      break;
    }
    case "climb": {
      // Reach for the ledge, then push down past it while the leading knee comes over.
      const t = Math.min(1, time / HOLD.climb);
      const pull = Math.sin(Math.PI * t);
      arm(pose, "L", 2.75 - 2.2 * t, 0.35 + 0.8 * pull, 0.2);
      arm(pose, "R", 2.55 - 2.0 * t, 0.35 + 0.8 * pull, 0.2);
      leg(pose, "L", 1.65 - 0.9 * t, -1.9 + 0.8 * t, 0.3);
      leg(pose, "R", -0.25 + 0.5 * t, -0.35 - 0.7 * pull, 0.3);
      j.spine[0] = -0.5 + 0.2 * t;
      j.head[0] = 0.35;
      j.scarf[0] = -0.3;
      pose.lift = -0.14 + 0.1 * t;
      break;
    }
    case "hang": {
      // Arms up and forward so the mitts rest on the lip, 1.49 m above the feet; legs dangle.
      arm(pose, "L", 1.34, 1.43, 0.06);
      arm(pose, "R", 1.34, 1.43, 0.06);
      leg(pose, "L", 0.22, -0.5, 0.4);
      leg(pose, "R", 0.06, -0.25, 0.4);
      j.head[0] = 0.25;
      j.scarf[0] = -0.08;
      break;
    }
    case "hop": {
      // Up off the saddle: legs straighter, pedals held where they were.
      leg(pose, "L", 0.65 + 0.25 * sin, -0.75 - 0.3 * cos, 0.7);
      leg(pose, "R", 0.65 - 0.25 * sin, -0.75 + 0.3 * cos, 0.7);
      arm(pose, "L", 1.2, 0.25, 0.16);
      arm(pose, "R", 1.2, 0.25, 0.16);
      j.spine[0] = -0.5;
      j.head[0] = 0.4;
      j.scarf[0] = -0.7 - 0.5 * stride;
      pose.lift = 0.05;
      break;
    }
    case "bike": {
      // Seated and leaning to the handlebars; the pedals turn with the distance ridden.
      leg(pose, "L", 1.2 + 0.35 * sin, -1.45 - 0.45 * cos, 0.7);
      leg(pose, "R", 1.2 - 0.35 * sin, -1.45 + 0.45 * cos, 0.7);
      arm(pose, "L", 1.4, 0.3, 0.14);
      arm(pose, "R", 1.4, 0.3, 0.14);
      j.spine[0] = -0.62;
      j.head[0] = 0.48;
      j.scarf[0] = -0.4 - 0.75 * stride;
      pose.lift = -0.06;
      break;
    }
  }
  return pose;
}

export function createAnimator(): Animator {
  const pose = clipPose("idle", 0, 0);
  return { clip: "idle", time: 0, phase: 0, airTime: 0, blend: 1, from: pose, pose, last: null };
}

/** What the player is doing. A hanging player is reported as `climb`, so `mode` decides. */
function wantedClip(state: PlayerState, shown: PoseClip, airTime: number): PoseClip {
  if (state.mode === "hang") return "hang";
  if (state.anim !== "bike" || state.mode !== "air") return state.anim;
  // A hop shows at once; rolling off a curb only if the drop lasts.
  return shown === "hop" || state.verticalSpeed > 0.4 || airTime >= FALL_DELAY ? "hop" : "bike";
}

/** The clip to show, given what is wanted this step. */
function nextClip(animator: Animator, wanted: PoseClip, airTime: number): PoseClip {
  const shown = animator.clip;
  if (wanted === "bike" || wanted === "hop" || wanted === "hang" || wanted === "jump" || wanted === "climb") return wanted;
  // Letting go of a ledge is a real fall, however short.
  if (shown === "hang" && wanted === "fall") return wanted;
  if (shown === "climb" && animator.time < HOLD.climb) return shown;
  if (wanted === "fall") return shown === "jump" || shown === "fall" || airTime >= FALL_DELAY ? wanted : shown;
  if (shown === "land" && animator.time < HOLD.land) return shown;
  if (wanted === "land") {
    if (shown === "jump" || shown === "fall") return "land";
    // Touching down from a drop too short to have been shown: carry on as before.
    return shown === "walk" || shown === "run" ? shown : "idle";
  }
  return wanted;
}

/** One fixed simulation step. Pure: it returns a new animator and changes nothing. */
export function stepAnimator(animator: Animator, state: PlayerState, dt: number, ride?: RideMotion): Animator {
  const { x, z } = state.position;
  const moved = animator.last ? Math.hypot(x - animator.last.x, z - animator.last.z) : 0;
  const distance = moved > TELEPORT ? 0 : moved;
  const airTime = state.mode === "air" ? animator.airTime + dt : 0;
  const clip = nextClip(animator, wantedClip(state, animator.clip, airTime), airTime);
  const changed = clip !== animator.clip;
  const time = changed ? 0 : animator.time + dt;
  const gait = clip === "walk" || clip === "run" ? clip : clip === "bike" || clip === "hop" ? "bike" : null;
  let phase = animator.phase;
  let stride = 0;
  if (gait) {
    // Pushing against a wall still reports walking: keep a small step instead of freezing.
    stride = Math.max(gait === "bike" ? 0 : 0.3, Math.min(1, distance / dt / FULL_SPEED[gait]));
    // The pedals turn only when driving forward: coasting, braking, reversing and hops hold them.
    const held = clip === "hop" || (clip === "bike" && ride !== undefined && !(ride.drive > 0 && ride.speed > 0));
    if (!held) phase = (phase + (distance / STRIDE[gait]) * Math.PI * 2) % (Math.PI * 2);
  } else if (clip === "idle") {
    phase = 0;
  }
  const from = changed ? animator.pose : animator.from;
  // Climbing and landing are over quickly, so they fade in faster.
  const fade = clip === "climb" || clip === "land" ? BLEND_SECONDS / 2 : BLEND_SECONDS;
  const blend = Math.min(1, (changed ? 0 : animator.blend) + dt / fade);
  const target = clipPose(clip, time, phase, stride);
  const pose = blend >= 1 ? target : mixPose(from, target, blend * blend * (3 - 2 * blend));
  return { clip, time, phase, airTime, blend, from, pose, last: { x, z } };
}
