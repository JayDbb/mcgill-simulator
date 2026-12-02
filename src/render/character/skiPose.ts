/**
 * The avatar's skiing poses: ready, downhill, tuck, snowplough, cross-country glide with pole
 * pushes, and a fall. Plain numbers like pose.ts, no rendering. `withSki` lays one over the clip
 * the avatar is playing, so it works with every look option (FEAT-205.2: the options change the
 * figure's parts, never its joints) and leaves the bike, sled and tennis poses alone: it applies
 * only to the clips that leave the limbs free (`emoteFree`), and the soles stay level on the skis.
 *
 * Conventions are pose.ts's: the figure faces -z, a positive x turn swings a hanging limb forward
 * and tips the torso back, a positive z turn moves a hanging limb toward +x (the figure's right).
 */
import type { Seat } from "./character.ts";
import { LEG, mixPose, soleHeight, type Pose } from "./pose.ts";

export type SkiStance = "ready" | "downhill" | "tuck" | "brake" | "glide" | "fall";

export interface SkiAction {
  stance: SkiStance;
  /** 0..1: how far the figure has gone from what it was doing into the pose. */
  weight: number;
  /** Seconds since the last pole push and which arm pushed it (-1 left, 1 right); glide only. */
  poleClock: number;
  poleSide: -1 | 1;
  /** -1..1, how hard the skier carves to the right; leans the body into the turn. */
  edge: number;
  /** Metres per second, for the scarf and the depth of the crouch. */
  speed: number;
  /** Tilt of the ground along the skis, radians; the figure leans with it. */
  pitch: number;
  /** Reduced motion: hold each stance still, with no pole swing or scissoring legs. */
  still?: boolean;
}

/** The skis' thickness and the binding: the boots stand this far above the snow. */
export const SKI_STACK = 0.05;
/** How long the pushing arm takes to haul back, and to come forward again, in seconds. */
export const POLE_PUSH_SECONDS = 0.35;
const POLE_RECOVER_SECONDS = 0.5;

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));
const smooth = (t: number): number => {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

type Side = "L" | "R";
const SIDES: readonly [Side, -1 | 1][] = [["L", -1], ["R", 1]];

function setLeg(pose: Pose, side: Side, thigh: number, knee: number, splay: number, toe = 0): void {
  const sign = side === "L" ? -1 : 1;
  const j = pose.joints;
  j[`leg${side}`] = [thigh, sign * toe, sign * splay];
  j[`knee${side}`] = [knee, 0, 0];
  // Turn the ankle back so the sole stays level on the ski.
  j[`foot${side}`] = [-(thigh + knee), 0, 0];
}

/** How far forward (-z, in the figure's own frame) a boot's ankle is, for placing the skis. */
export function ankleForward(pose: Pose, side: Side): number {
  const thigh = pose.joints[`leg${side}`][0];
  const shin = thigh + pose.joints[`knee${side}`][0];
  return LEG.thigh * Math.sin(thigh) + LEG.shin * Math.sin(shin);
}

/** The pole arm's angle: reaching forward, hauled back through the push, then brought forward again. */
function poleArm(clock: number): { swing: number; elbow: number } {
  if (clock < POLE_PUSH_SECONDS) {
    const t = smooth(clock / POLE_PUSH_SECONDS);
    return { swing: lerp(1.05, -0.8, t), elbow: lerp(0.45, 0.05, t) };
  }
  const t = smooth((clock - POLE_PUSH_SECONDS) / POLE_RECOVER_SECONDS);
  return { swing: lerp(-0.8, 0.55, t), elbow: lerp(0.05, 0.6, t) };
}

function target(base: Pose, action: SkiAction): Pose {
  const pose = mixPose(base, base, 0);
  const j = pose.joints;
  const { stance, speed } = action;
  const lean = clamp(action.edge, -1, 1);
  const quick = clamp(speed / 12, 0, 1);
  switch (stance) {
    case "ready": {
      // Standing on the skis, knees soft, the poles planted a little ahead.
      for (const [side, sign] of SIDES) {
        setLeg(pose, side, 0.22, -0.4, 0.05);
        j[`arm${side}`] = [0.55, 0, sign * 0.22];
        j[`elbow${side}`] = [0.55, 0, 0];
      }
      j.spine[0] = -0.08;
      j.head[0] = 0.05;
      break;
    }
    case "downhill": {
      // A skier's crouch: knees bent, leaning into the slope, hands forward and low.
      for (const [side, sign] of SIDES) {
        setLeg(pose, side, 0.55 + 0.1 * quick, -0.9 - 0.2 * quick, 0.06);
        j[`arm${side}`] = [0.75, 0, sign * 0.3];
        j[`elbow${side}`] = [0.75, 0, 0];
      }
      j.spine[0] = -0.38 - 0.1 * quick;
      j.head[0] = 0.3;
      j.scarf[0] = -0.4 - 0.5 * quick;
      break;
    }
    case "tuck": {
      // Deep crouch, chest on the thighs, fists tucked under the chin: as small as it gets.
      for (const [side, sign] of SIDES) {
        setLeg(pose, side, 1.1, -1.75, 0.04);
        j[`arm${side}`] = [1.45, 0, sign * 0.12];
        j[`elbow${side}`] = [1.25, 0, 0];
      }
      j.spine[0] = -1.0;
      j.head[0] = 0.75;
      j.scarf[0] = -0.7 - 0.5 * quick;
      break;
    }
    case "brake": {
      // The snowplough: tips together, tails apart, knees in, poles out to the sides.
      for (const [side, sign] of SIDES) {
        setLeg(pose, side, 0.45, -0.8, 0.2, -0.28);
        j[`arm${side}`] = [0.35, 0, sign * 0.7];
        j[`elbow${side}`] = [0.4, 0, 0];
      }
      j.spine[0] = -0.12;
      j.head[0] = 0.1;
      j.scarf[0] = -0.3 - 0.3 * quick;
      break;
    }
    case "glide": {
      // Cross-country: upright and long, the legs scissoring with each push, the arms driving the poles.
      const s = action.poleSide;
      const clock = action.still ? 10 : action.poleClock;
      const kick = action.still ? 0 : s * (2 * smooth(clock / 0.5) - 1);
      setLeg(pose, "R", 0.2 + 0.2 * kick, -0.3 - 0.25 * Math.max(0, -kick), 0.04);
      setLeg(pose, "L", 0.2 - 0.2 * kick, -0.3 - 0.25 * Math.max(0, kick), 0.04);
      const push = poleArm(clock);
      const side: Side = s === 1 ? "R" : "L";
      const other: Side = s === 1 ? "L" : "R";
      const rest = { swing: 0.55, elbow: 0.5 };
      for (const [name, sign] of SIDES) {
        const arm = action.still ? rest : name === side ? push : { swing: lerp(rest.swing, 0.9, 0.5), elbow: rest.elbow };
        j[`arm${name}`] = [arm.swing, 0, sign * 0.14];
        j[`elbow${name}`] = [arm.elbow, 0, 0];
      }
      // The hauling shoulder dips the torso a little.
      const haul = action.still || clock >= POLE_PUSH_SECONDS ? 0 : Math.sin((clock / POLE_PUSH_SECONDS) * Math.PI);
      j.spine[0] = -0.18 - 0.14 * haul;
      j.spine[1] = (other === "L" ? 1 : -1) * 0.06 * haul;
      j.head[0] = 0.12;
      j.scarf[0] = -0.3 - 0.4 * quick;
      break;
    }
    case "fall": {
      // Sat down in the snow, boots out in front, arms thrown back, a bit winded.
      for (const [side, sign] of SIDES) {
        j[`leg${side}`] = [1.35, 0, sign * 0.3];
        j[`knee${side}`] = [-0.1, 0, 0];
        j[`foot${side}`] = [-0.75, 0, 0];
        j[`arm${side}`] = [-0.45, 0, sign * 0.7];
        j[`elbow${side}`] = [0.3, 0, 0];
      }
      j.spine[0] = 0.25;
      j.head[0] = -0.15;
      j.scarf[0] = -0.1;
      pose.lift = 0;
      pose.lift -= Math.min(soleHeight(pose, "L"), soleHeight(pose, "R")) + 0.02;
      return pose;
    }
  }
  // The soles rest on the skis: the lower boot sits one ski's thickness above the snow.
  pose.lift = 0;
  pose.lift -= Math.min(soleHeight(pose, "L"), soleHeight(pose, "R")) - SKI_STACK;
  // A carve drops the inside hip a little, which reads as weight on the edge.
  j.spine[2] = -0.12 * lean;
  j.head[2] = 0.06 * lean;
  return pose;
}

/** Lays the skiing pose over a pose, leaving it as it was at zero weight. Pure: it returns a new pose. */
export function withSki(base: Pose, action: SkiAction | undefined): Pose {
  if (!action || action.weight <= 0) return base;
  return mixPose(base, target(base, action), smooth(action.weight));
}

/** The pose a ski action asks for, whole, for the gear and tests to read the boots from. */
export function skiTarget(action: SkiAction, base: Pose): Pose {
  return target(base, action);
}

/** Whether the pose is held on skis: the rider leans with the ground, and into a carve. */
export function skiSeat(action: SkiAction | undefined): Seat | undefined {
  if (!action || action.weight <= 0) return undefined;
  const w = smooth(action.weight);
  return { pitch: action.pitch * w, roll: action.stance === "fall" ? 0 : -0.14 * action.edge * w, seat: 0, back: 0 };
}

