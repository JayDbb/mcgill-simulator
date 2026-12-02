/**
 * ART-109.3: the character's animation, as plain numbers with no rendering.
 * It reads the simulation's `PlayerState` (and the bicycle's motion) and advances once per fixed
 * simulation step, so equal inputs always give equal poses.
 *
 * The model faces -z. A positive x rotation swings a hanging limb forward and tips the torso
 * backward. A positive z rotation moves a hanging limb toward +x, the character's right.
 */
import { PLAYER, type AnimClip, type PlayerState } from "../../player/controller.ts";
import { BIKE_SEAT, gripAt, PEDAL, pedalAt, SLED_FIT } from "./bikeFit.ts";
import { applyRacket, type RacketAction } from "./racketPose.ts";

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
export type PoseClip = AnimClip | "hang" | "hop" | "sled";

/** What the bicycle is doing, which `PlayerState` does not carry. */
export interface RideMotion {
  /** Signed metres per second; negative is rolling backwards. */
  speed: number;
  /** The throttle, -1..1. */
  drive: number;
  /** Sitting on a sled instead of a bicycle: the pose is the seated one, with no pedals. */
  sled?: boolean;
}

/**
 * What the hands are doing with a snowball, which `PlayerState` does not carry. It shows over
 * any clip that leaves the arms free, so the legs keep walking.
 */
export type SnowAction =
  /** Both mitts pat the snow together. `time` is seconds since it began. */
  | { kind: "pack"; time: number }
  /** A packed ball in the right mitt. `time` is seconds since it was finished. */
  | { kind: "hold"; time: number }
  /** `wind` is 0..1 up to the release, which is at 1; `follow` is 0..1 after it. */
  | { kind: "throw"; wind: number; follow: number }
  /** A tennis stroke (racketPose.ts). */
  | RacketAction;

/** Where the throwing mitt lets go of the ball, relative to the feet, facing -z. */
export const RELEASE = { x: 0.3, y: 1.45, z: -0.3 } as const;

export interface Pose {
  /** Hip offset from standing height, in metres. */
  lift: number;
  joints: Record<Joint, Angles>;
}

/** Metres travelled in one full cycle (two steps, or one turn of the pedals). */
export const STRIDE = { walk: 2.1, run: 2.8, bike: 4 } as const;
/** Metres per second at which each gait is drawn at full size. */
export const FULL_SPEED = { walk: PLAYER.walkSpeed, run: PLAYER.sprintSpeed, bike: 5 } as const;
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

const SPINE_Y = 0.93;
const SHOULDER = { x: 0.245, y: 1.33 };
const UPPER_ARM = 0.25;
/** The mitt's middle below the elbow. */
const FOREARM = 0.265;
const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

type Vec = [x: number, y: number, z: number];

/**
 * Turns the leg so that its ankle is `y` metres up and `z` along the figure (forward is -z), with
 * the knee leading and the sole level. Exact whenever the ankle is within reach.
 */
function reachLeg(pose: Pose, side: "L" | "R", y: number, z: number): void {
  const dy = y - (HIP_HEIGHT + pose.lift);
  const forward = -z;
  const distance = clamp(Math.hypot(forward, dy), 0.05, LEG.thigh + LEG.shin - 0.002);
  const line = Math.atan2(forward, -dy);
  const open = Math.acos(clamp((LEG.thigh ** 2 + distance ** 2 - LEG.shin ** 2) / (2 * LEG.thigh * distance), -1, 1));
  const thigh = line + open;
  const shin = Math.atan2(forward - LEG.thigh * Math.sin(thigh), -dy - LEG.thigh * Math.cos(thigh));
  leg(pose, side, thigh, shin - thigh, 1);
}

/**
 * Raises one boot by `rise` metres without moving it along the figure, keeping the sole's tilt.
 * The leg bends to do it; past its reach it stops short.
 */
export function raiseFoot(pose: Pose, side: "L" | "R", rise: number): void {
  const thigh = pose.joints[`leg${side}`][0];
  const shin = thigh + pose.joints[`knee${side}`][0];
  const tilt = shin + pose.joints[`foot${side}`][0];
  const y = HIP_HEIGHT + pose.lift - LEG.thigh * Math.cos(thigh) - LEG.shin * Math.cos(shin);
  const z = -(LEG.thigh * Math.sin(thigh) + LEG.shin * Math.sin(shin));
  reachLeg(pose, side, y + rise, z);
  pose.joints[`foot${side}`][0] = tilt - (pose.joints[`leg${side}`][0] + pose.joints[`knee${side}`][0]);
}

/** Turns (a, b) by `angle`, the way a positive rotation about the third axis does. */
function turn(a: number, b: number, angle: number): [number, number] {
  return [a * Math.cos(angle) - b * Math.sin(angle), a * Math.sin(angle) + b * Math.cos(angle)];
}

/**
 * Turns the arm so that its mitt is at `target`, in figure space, whatever the spine is doing.
 * `weight` blends from what the arm was doing; 1 puts the mitt exactly there.
 */
function reachArm(pose: Pose, side: "L" | "R", target: Vec, weight = 1): void {
  const sign = side === "L" ? -1 : 1;
  const [sx, sy, sz] = pose.joints.spine;
  // The target seen from the spine's joint, turned back through the spine's own rotation.
  let x = target[0];
  let y = target[1] - (HIP_HEIGHT + pose.lift + (SPINE_Y - HIP_HEIGHT));
  let z = target[2];
  [y, z] = turn(y, z, -sx);
  [z, x] = turn(z, x, -sy);
  [x, y] = turn(x, y, -sz);
  const p: Vec = [x - sign * SHOULDER.x, y - (SHOULDER.y - SPINE_Y), z];
  const length = clamp(Math.hypot(...p), 0.06, UPPER_ARM + FOREARM - 0.004);
  // The elbow bends until |e + Rx(b) f| equals that length, e and f being the two segments.
  const e: Vec = [sign * 0.01, -UPPER_ARM, 0];
  const f: Vec = [sign * 0.01, -FOREARM, -0.005];
  const a1 = e[1] * f[1];
  const b1 = -e[1] * f[2];
  const c1 = (length ** 2 - (e[0] ** 2 + e[1] ** 2) - (f[0] ** 2 + f[1] ** 2 + f[2] ** 2) - 2 * e[0] * f[0]) / 2;
  const elbow = Math.atan2(b1, a1) + Math.acos(clamp(c1 / Math.hypot(a1, b1), -1, 1));
  // The mitt as seen from the shoulder before the arm itself turns, then the two turns that reach p.
  const v: Vec = [
    e[0] + f[0],
    e[1] + f[1] * Math.cos(elbow) - f[2] * Math.sin(elbow),
    f[1] * Math.sin(elbow) + f[2] * Math.cos(elbow),
  ];
  const splay = -Math.acos(clamp(p[0] / Math.hypot(v[0], v[1]), -1, 1)) - Math.atan2(v[1], v[0]);
  const [, lowered] = turn(v[0], v[1], splay);
  const swing = Math.atan2(p[2], p[1]) - Math.atan2(v[2], lowered);
  const was = pose.joints[`arm${side}`];
  const mix = (from: number, to: number): number => from + (to - from) * weight;
  pose.joints[`arm${side}`] = [mix(was[0], swing), mix(was[1], 0), mix(was[2], splay)];
  pose.joints[`elbow${side}`][0] = mix(pose.joints[`elbow${side}`][0], elbow);
}

const smooth = (t: number): number => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
const lerp = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The throwing mitt: resting on the ball, at the top of the windup, and where the follow-through ends. */
const BALL_HAND: Vec = [0.17, 1.02, -0.34];
const OTHER: Vec = [-0.17, 1.02, -0.3];
const WOUND: Vec = [0.36, 1.62, 0.12];
const LET_GO: Vec = [RELEASE.x, RELEASE.y, RELEASE.z];
const FOLLOWED: Vec = [-0.02, 0.9, -0.36];

/** Lays the snowball action over a pose, leaving the legs alone. Pure: it returns a new pose. */
export function withSnowAction(base: Pose, action: SnowAction | undefined): Pose {
  if (!action) return base;
  const pose = mixPose(base, base, 0);
  if (action.kind === "racket") {
    applyRacket(pose, action, reachArm);
    return pose;
  }
  const j = pose.joints;
  if (action.kind === "pack") {
    const w = smooth(action.time / 0.15);
    const beat = Math.sin(action.time * Math.PI * 2 * 2.5);
    const gap = 0.062 + 0.018 * (0.5 + 0.5 * Math.cos(action.time * Math.PI * 2 * 5));
    j.head[0] += 0.28 * w;
    j.spine[0] += 0.12 * w;
    reachArm(pose, "L", [-gap, 1.07 - 0.025 * beat, -0.33], w);
    reachArm(pose, "R", [gap, 1.07 + 0.025 * beat, -0.33], w);
  } else if (action.kind === "hold") {
    reachArm(pose, "R", BALL_HAND);
    reachArm(pose, "L", OTHER, 1 - smooth(action.time / 0.2));
  } else {
    const { wind, follow } = action;
    // Up and back for most of the windup, then fast forward to the release.
    const reach = follow > 0
      ? lerp(LET_GO, FOLLOWED, smooth(follow))
      : wind < 0.7 ? lerp(BALL_HAND, WOUND, smooth(wind / 0.7)) : lerp(WOUND, LET_GO, smooth((wind - 0.7) / 0.3));
    const fade = 1 - smooth((follow - 0.55) / 0.45);
    j.spine[0] += 0.14 * Math.sin(Math.PI * 0.5 * Math.min(1, wind)) * (1 - smooth(follow)) - 0.1 * smooth(follow) * fade;
    j.head[0] += 0.1 * fade;
    reachArm(pose, "R", reach, fade);
    reachArm(pose, "L", lerp(OTHER, [-0.3, 1.2, -0.12], smooth(wind)), fade);
  }
  return pose;
}

/**
 * Seated on the bicycle, in figure space (the figure is then raised and moved back by `BIKE_SEAT`):
 * each boot on its pedal at the crank angle, each mitt on its grip at the steering angle.
 */
function onBike(pose: Pose, phase: number, steer: number): void {
  for (const [side, sign] of [["L", -1], ["R", 1]] as const) {
    const pedal = pedalAt(sign, phase);
    // The ankle stands a boot's height above the pedal, with the ball of the foot on it.
    reachLeg(pose, side, pedal.y + PEDAL.thickness / 2 + 0.1 - BIKE_SEAT.seat, pedal.z + 0.05 - BIKE_SEAT.back);
    const grip = gripAt(sign, steer);
    reachArm(pose, side, [grip.x, grip.y + 0.03 - BIKE_SEAT.seat, grip.z - BIKE_SEAT.back]);
  }
}

/**
 * The pose a clip asks for, before cross-fading.
 * `stride` is 0..1: how fast the player really moves compared with the gait's full speed.
 * `steer` is the handlebar position, -1..1, and `phase` the crank angle while on the bike.
 */
export function clipPose(clip: PoseClip, time: number, phase: number, stride = 1, steer = 0): Pose {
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
      // Up off the saddle, the pedals held where they were and the mitts still on the grips.
      j.spine[0] = -0.66;
      j.head[0] = 0.4;
      j.scarf[0] = -0.7 - 0.5 * stride;
      pose.lift = 0.035;
      onBike(pose, phase, steer);
      break;
    }
    case "bike": {
      // Seated and leaning to the handlebars; the pedals turn with the crank.
      j.spine[0] = -0.62;
      j.head[0] = 0.48;
      j.scarf[0] = -0.4 - 0.75 * stride;
      pose.lift = -0.05;
      onBike(pose, phase, steer);
      break;
    }
    case "sled": {
      // Sitting on the deck, leaning back a little, boots out front and mitts on the knees.
      j.spine[0] = 0.12;
      j.head[0] = -0.1;
      j.scarf[0] = -0.3 - 0.4 * stride;
      pose.lift = SLED_FIT.deck + 0.1 - HIP_HEIGHT;
      for (const [side, sign] of [["L", -1], ["R", 1]] as const) {
        reachLeg(pose, side, SLED_FIT.deck + 0.105, -SLED_FIT.ankleAhead - sign * 0.03);
        reachArm(pose, side, [sign * 0.19, 0.68, -0.32]);
      }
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
function wantedClip(state: PlayerState, shown: PoseClip, airTime: number, ride?: RideMotion): PoseClip {
  if (state.mode === "hang") return "hang";
  if (state.anim === "bike" && ride?.sled) return "sled";
  if (state.anim !== "bike" || state.mode !== "air") return state.anim;
  // A hop shows at once; rolling off a curb only if the drop lasts.
  return shown === "hop" || state.verticalSpeed > 0.4 || airTime >= FALL_DELAY ? "hop" : "bike";
}

/** The clip to show, given what is wanted this step. */
function nextClip(animator: Animator, wanted: PoseClip, airTime: number): PoseClip {
  const shown = animator.clip;
  if (wanted === "bike" || wanted === "sled" || wanted === "hop" || wanted === "hang" || wanted === "jump" || wanted === "climb") return wanted;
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
export function stepAnimator(
  animator: Animator,
  state: PlayerState,
  dt: number,
  ride?: RideMotion,
  snow?: SnowAction,
): Animator {
  const { x, z } = state.position;
  const moved = animator.last ? Math.hypot(x - animator.last.x, z - animator.last.z) : 0;
  const distance = moved > TELEPORT ? 0 : moved;
  const airTime = state.mode === "air" ? animator.airTime + dt : 0;
  const clip = nextClip(animator, wantedClip(state, animator.clip, airTime, ride), airTime);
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
    // On the bicycle the crank itself says where the pedals are, so the boots stay on them.
    if (gait === "bike" && state.ride) phase = state.ride.pedalPhase;
  } else if (clip === "idle") {
    phase = 0;
  }
  const from = changed ? animator.pose : animator.from;
  // Climbing and landing are over quickly, so they fade in faster.
  const fade = clip === "climb" || clip === "land" ? BLEND_SECONDS / 2 : BLEND_SECONDS;
  const blend = Math.min(1, (changed ? 0 : animator.blend) + dt / fade);
  const target = clipPose(clip, time, phase, stride, state.ride?.steer ?? 0);
  const faded = blend >= 1 ? target : mixPose(from, target, blend * blend * (3 - 2 * blend));
  // The arms are taken by the ledge, the bicycle and the sled; elsewhere the snowball acts over the clip.
  const free = clip !== "hang" && clip !== "climb" && clip !== "bike" && clip !== "hop" && clip !== "sled";
  const pose = free ? withSnowAction(faded, snow) : faded;
  return { clip, time, phase, airTime, blend, from, pose, last: { x, z } };
}
