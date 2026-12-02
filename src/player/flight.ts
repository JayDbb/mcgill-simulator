/**
 * Free flight (FEAT-223): an always-available explorer mode, separate from the Fun Mode glider.
 * Pure fixed-step dynamics over `WorldCollision`, no DOM and no Three.js, like `stepPlayer`.
 *
 * The craft is always moving. Look-direction steering: the heading turns toward where the camera looks
 * (with the move keys held), the nose follows the camera's pitch, Space climbs and C descends, Shift is
 * the throttle. Below the lift speed the craft sinks and its nose drops; above the altitude cap it is
 * pushed down; near the edge of the playable bounds it is pushed back. Buildings and landmark solids are
 * swept with the same capsule sweep the walker uses, so it slides or bounces and never ends inside one.
 * `position` is the centre of the body, `FLIGHT.halfHeight` above its lowest point.
 */
import type { Bounds } from "../core/coords.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";
import { PLAYER, teleportPlayer, type PlayerState } from "./controller.ts";

/** The walker's collision, plus the point-in-solid query `FootprintCollision` has; without it the last guard is skipped. */
export type FlightCollision = WorldCollision & { solidAt?(x: number, y: number, z: number): boolean };

export const FLIGHT = {
  /** Metres per second at full throttle (Shift), the hard top speed. */
  maxSpeed: 40,
  cruiseSpeed: 18,
  /** Throttle off the other way (S): the craft slows to this and loses lift. */
  brakeSpeed: 9,
  /** Below this the craft stalls: its nose drops and it sinks. */
  liftSpeed: 12,
  /** The slowest it can fly. */
  floorSpeed: 5,
  /** Metres per second of sink at standstill; falls off to zero at `liftSpeed`. */
  sink: 7,
  /** Seconds for the speed to close most of the way to the throttle's target. */
  throttleLag: 1.1,
  sprintLag: 0.7,
  /** Metres per second squared a dive gains and a climb loses. */
  slope: 9,
  turnRate: 1.7,
  pitchRate: 1.3,
  maxPitch: 1.0,
  maxBank: 0.75,
  /** Metres above the terrain the craft may fly. */
  ceiling: 400,
  /** Metres below the ceiling where the push down begins. */
  ceilingSoft: 40,
  /** Metres inside the bounds where the push back begins, and its speed at the edge. */
  edgeSoft: 90,
  edgePush: 28,
  /** The body is a short capsule: it keeps this far off the ground and roofs. */
  halfHeight: 0.35,
  radius: 0.5,
  /** The run-up before lift-off: the speed it starts at and the speed it lifts off at. */
  runStart: 3,
  liftOff: 11,
  /** Metres above the ground at which take-off is over. */
  takeoffAltitude: 4,
  takeoffSeconds: 8,
  /** Touching down at or below this speed, with the nose not steeply down, lands. */
  landSpeed: 15,
  /** The key's descent: the autopilot glides down for at most this long, then sets down at a safe spot. */
  landingSeconds: 6,
  /** A floor this far above the body's feet is stepped up onto instead of blocking it. */
  hopReach: 3,
} as const;

export type FlightPhase = "takeoff" | "cruise" | "landing";

export interface FlightState {
  /** Centre of the body. */
  position: Vec3;
  /** Radians, 0 faces north (-z), positive turns toward east (as `PlayerState.facing`). */
  heading: number;
  /** Radians, positive nose up. */
  pitch: number;
  /** Metres per second along the nose. */
  speed: number;
  /** Radians, positive rolls to the right. */
  bank: number;
  phase: FlightPhase;
  /** Seconds in this phase. */
  phaseTime: number;
  /** Metres above the terrain under the craft. */
  altitude: number;
  /** 0..1: how far into the push-back zone at the edge of the map. */
  edge: number;
  /** The body touched the ground, a roof or a ceiling on the last step. */
  contact: boolean;
  /** Set on the step that touches down and lands; the caller returns to walking. */
  landed: boolean;
  /** The vertical speed of the last step, metres per second. */
  climb: number;
}

export interface FlightIntent {
  /** -1..1: positive follows the camera's direction, negative brakes. */
  forward: number;
  /** -1..1: positive turns toward the camera's right. */
  right: number;
  sprint: boolean;
  climb: boolean;
  descend: boolean;
  /** Radians. 0 faces north (-z); positive turns toward east. */
  cameraYaw: number;
  /** -1..1: how far the camera looks above (positive) or below its neutral pitch. */
  look: number;
  /** The key's descent: glide down and land. */
  land?: boolean;
}

const NEUTRAL: FlightIntent = {
  forward: 0, right: 0, sprint: false, climb: false, descend: false, cameraYaw: 0, look: 0,
};
export const flightIntent = (patch: Partial<FlightIntent> = {}): FlightIntent => ({ ...NEUTRAL, ...patch });

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));
/** Moves `value` toward `target` by at most `step`. */
const approach = (value: number, target: number, step: number): number =>
  value + clamp(target - value, -step, step);

/** Starts a flight from a walker: a run-up along `heading`, on the ground or from the air. */
export function createFlight(collision: WorldCollision, from: Vec3, heading: number): FlightState {
  const ground = collision.terrainHeight(from.x, from.z);
  const surface = collision.surfaceHeight(from.x, from.z, from.y);
  const centre = Math.max(from.y, surface) + FLIGHT.halfHeight + 0.02;
  return {
    position: { x: from.x, y: centre, z: from.z },
    heading,
    pitch: 0,
    speed: from.y > surface + 1 ? FLIGHT.liftOff + 2 : FLIGHT.runStart,
    bank: 0,
    phase: "takeoff",
    phaseTime: 0,
    altitude: centre - ground,
    edge: 0,
    contact: true,
    landed: false,
    climb: 0,
  };
}

/** The distance inside each side of the bounds, and the inward push direction weighted by depth. */
export function edgePressure(position: Vec3, bounds: Bounds): { depth: number; x: number; z: number } {
  const sides = [
    { d: position.x - bounds.minX, nx: 1, nz: 0 },
    { d: bounds.maxX - position.x, nx: -1, nz: 0 },
    { d: position.z - bounds.minZ, nx: 0, nz: 1 },
    { d: bounds.maxZ - position.z, nx: 0, nz: -1 },
  ];
  let depth = 0;
  let x = 0;
  let z = 0;
  for (const side of sides) {
    const f = clamp((FLIGHT.edgeSoft - side.d) / FLIGHT.edgeSoft, 0, 1);
    if (f <= 0) continue;
    depth = Math.max(depth, f);
    x += side.nx * f;
    z += side.nz * f;
  }
  const length = Math.hypot(x, z);
  return length > 0 ? { depth, x: x / length, z: z / length } : { depth: 0, x: 0, z: 0 };
}

/** Sample points of the body, relative to its centre: the centre, both ends and the sides. */
const BODY: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 0], [0, 0.3, 0], [0, -0.3, 0], [0.3, 0, 0], [-0.3, 0, 0], [0, 0, 0.3], [0, 0, -0.3],
];

/** True when any sample point of the body (lifted a hair, so resting on a lid is not inside it) is in a solid. */
export function occupied(collision: FlightCollision, centre: Vec3): boolean {
  const { solidAt } = collision;
  if (!solidAt) return false;
  return BODY.some(([dx, dy, dz]) => solidAt.call(collision, centre.x + dx, centre.y + dy + 0.02, centre.z + dz));
}

/** One fixed step. Deterministic for equal inputs; returns a new state. */
export function stepFlight(
  state: FlightState,
  intent: FlightIntent,
  collision: FlightCollision,
  bounds: Bounds,
  dt: number,
): FlightState {
  const landing = state.phase === "landing" || intent.land === true;
  let phase: FlightPhase = landing ? "landing" : state.phase;
  const phaseTime = phase === state.phase ? state.phaseTime + dt : 0;
  let { heading, pitch, speed, bank } = state;
  const here = state.position;
  const ground = collision.terrainHeight(here.x, here.z);
  const altitude = here.y - ground;
  const edge = edgePressure(here, bounds);

  // Heading: toward the camera's direction while a move key is held; S alone only brakes.
  const ahead = Math.max(0, intent.forward);
  const sx = ahead * Math.sin(intent.cameraYaw) + intent.right * Math.cos(intent.cameraYaw);
  const sz = -ahead * Math.cos(intent.cameraYaw) + intent.right * Math.sin(intent.cameraYaw);
  const steering = Math.hypot(sx, sz) > 0.05 && phase !== "landing";
  let turn = 0;
  if (steering) {
    const wanted = wrap(Math.atan2(sx, -sz) - heading);
    turn = clamp(wanted, -FLIGHT.turnRate * dt, FLIGHT.turnRate * dt);
  }
  // Near the edge a craft heading outward turns back, faster the deeper it is.
  if (edge.depth > 0) {
    const out = Math.sin(heading) * -edge.x + -Math.cos(heading) * -edge.z;
    if (out > 0) {
      const inward = wrap(Math.atan2(edge.x, -edge.z) - heading);
      turn = clamp(turn + clamp(inward, -1, 1) * FLIGHT.turnRate * 2 * edge.depth * dt, -FLIGHT.turnRate * 2 * dt, FLIGHT.turnRate * 2 * dt);
    }
  }
  heading = wrap(heading + turn);
  bank = approach(bank, clamp((turn / dt / FLIGHT.turnRate) * FLIGHT.maxBank, -FLIGHT.maxBank, FLIGHT.maxBank), 2.2 * dt);

  // Pitch: follows the camera's pitch while steering, plus the climb and descend keys.
  let pitchTarget = (steering ? intent.look * 0.8 : 0) + (intent.climb ? 0.7 : 0) - (intent.descend ? 0.7 : 0);
  if (speed < FLIGHT.liftSpeed) pitchTarget -= ((FLIGHT.liftSpeed - speed) / FLIGHT.liftSpeed) * 0.7;
  if (phase === "takeoff") {
    pitchTarget = speed >= FLIGHT.liftOff ? Math.max(pitchTarget, 0.4) : Math.max(pitchTarget, 0);
    if (state.contact && speed < FLIGHT.liftOff) pitchTarget = 0;
  }
  if (phase === "landing") pitchTarget = altitude > 8 ? -0.5 : -0.1;
  const soft = clamp((altitude - (FLIGHT.ceiling - FLIGHT.ceilingSoft)) / FLIGHT.ceilingSoft, 0, 1);
  if (soft > 0) pitchTarget = Math.min(pitchTarget, -0.3 * soft);
  pitchTarget = clamp(pitchTarget, -FLIGHT.maxPitch, FLIGHT.maxPitch);
  pitch = approach(pitch, pitchTarget, FLIGHT.pitchRate * dt);

  // Speed: the throttle's target, a dive gains and a climb loses, and nothing exceeds the top speed.
  let target: number = intent.sprint ? FLIGHT.maxSpeed : intent.forward < -0.05 ? FLIGHT.brakeSpeed : FLIGHT.cruiseSpeed;
  if (phase === "takeoff") target = Math.max(target, FLIGHT.liftOff + 3);
  if (phase === "landing") target = Math.min(target, 10);
  const lag = intent.sprint ? FLIGHT.sprintLag : FLIGHT.throttleLag;
  speed += (target - speed) * (1 - Math.exp(-dt / lag));
  speed -= FLIGHT.slope * Math.sin(pitch) * dt;
  // The run-up accelerates along the ground from a standing start.
  if (phase === "takeoff" && state.contact) speed = Math.max(speed, state.speed + 6 * dt);
  speed = clamp(speed, FLIGHT.floorSpeed, FLIGHT.maxSpeed);

  // Velocity: along the nose, less the sink of a craft below its lift speed, plus the edge push.
  const sink = FLIGHT.sink * (1 - clamp(speed / FLIGHT.liftSpeed, 0, 1)) ** 1.5;
  const flat = Math.cos(pitch) * speed;
  let vx = Math.sin(heading) * flat;
  let vz = -Math.cos(heading) * flat;
  let vy = Math.sin(pitch) * speed - sink;
  if (edge.depth > 0) {
    const push = FLIGHT.edgePush * edge.depth * edge.depth;
    vx += edge.x * push;
    vz += edge.z * push;
  }
  if (soft >= 1 || altitude >= FLIGHT.ceiling) vy = Math.min(vy, -1);

  // Move: sweep the body horizontally, sliding along what it hits; then settle on the surface under it.
  const bottom = (p: Vec3): Vec3 => ({ x: p.x, y: p.y - FLIGHT.halfHeight, z: p.z });
  const height = FLIGHT.halfHeight * 2;
  let position: Vec3 = { x: here.x, y: here.y + vy * dt, z: here.z };
  let remaining = 1;
  let bounced = false;
  for (let attempt = 0; attempt < 3 && remaining > 1e-4; attempt++) {
    const goal = { x: position.x + vx * dt * remaining, y: position.y, z: position.z + vz * dt * remaining };
    const [hit] = collision.sweepCapsule(bottom(position), bottom(goal), FLIGHT.radius, height);
    if (!hit) {
      position = goal;
      break;
    }
    bounced = true;
    position = { x: hit.position.x, y: position.y, z: hit.position.z };
    remaining *= 1 - hit.t;
    // Keep only the part of the velocity that runs along the face.
    const into = vx * hit.normal.x + vz * hit.normal.z;
    if (into < 0) {
      vx -= into * hit.normal.x;
      vz -= into * hit.normal.z;
    }
  }
  if (bounced) speed = Math.max(FLIGHT.floorSpeed, speed * 0.985);

  // The edge of the world is a hard stop, however fast the craft comes.
  position.x = clamp(position.x, bounds.minX + 1, bounds.maxX - 1);
  position.z = clamp(position.z, bounds.minZ + 1, bounds.maxZ - 1);

  // Ceiling of the altitude cap.
  const terrain = collision.terrainHeight(position.x, position.z);
  if (position.y > terrain + FLIGHT.ceiling) {
    position.y = terrain + FLIGHT.ceiling;
    pitch = Math.min(pitch, 0);
  }
  // Headroom: an overhang above stops the climb.
  const top = position.y + FLIGHT.halfHeight;
  const roof = collision.ceiling(position.x, position.z, here.y - FLIGHT.halfHeight, top);
  let contact = false;
  if (roof !== null && top > roof) {
    position.y = roof - FLIGHT.halfHeight;
    pitch = Math.min(pitch, 0);
    contact = true;
  }
  // The surface: terrain, stair treads, floors and the lids of buildings and landmarks.
  const feet = position.y - FLIGHT.halfHeight;
  const surface = collision.surfaceHeight(position.x, position.z, Math.max(feet, here.y - FLIGHT.halfHeight));
  let touched = false;
  if (feet < surface) {
    position.y = surface + FLIGHT.halfHeight;
    touched = true;
    contact = true;
    // Skimming the ground at speed: the nose comes up instead of digging in.
    if (pitch < 0) pitch = Math.max(pitch, 0.05);
  }

  // Last guard: whatever got through (a landing or stair floor has no walls for the sweep), the body is never
  // left in a solid. A floor within reach is a step up; anything else puts the craft back where it was.
  if (occupied(collision, position)) {
    const lifted = collision.surfaceHeight(position.x, position.z, position.y + FLIGHT.hopReach) + FLIGHT.halfHeight;
    const hop = { x: position.x, y: Math.max(position.y, lifted), z: position.z };
    if (lifted > position.y && !occupied(collision, hop)) {
      position = hop;
    } else {
      position = { ...here };
      speed = Math.max(FLIGHT.floorSpeed, speed * 0.7);
      pitch = Math.max(pitch, 0.1);
    }
    touched = true;
    contact = true;
  }

  let landed = false;
  if (touched && phase !== "takeoff" && speed <= FLIGHT.landSpeed && !intent.climb && pitch <= 0.2) {
    landed = !collision.waterAt(position.x, position.z) && !collision.steepUphill?.(position.x, position.z);
  }
  if (touched && phase === "landing" && !landed && phaseTime > 0.5 && !collision.waterAt(position.x, position.z)) {
    landed = !collision.steepUphill?.(position.x, position.z);
  }
  // Keep the take-off honest: lift-off clears the ground, or the run-up ends after a few seconds.
  const nextAltitude = position.y - terrain;
  if (phase === "takeoff" && (nextAltitude - FLIGHT.halfHeight > FLIGHT.takeoffAltitude || phaseTime > FLIGHT.takeoffSeconds)) phase = "cruise";

  return {
    position,
    heading,
    pitch,
    speed,
    bank,
    phase,
    phaseTime: phase === state.phase ? phaseTime : 0,
    altitude: nextAltitude,
    edge: edgePressure(position, bounds).depth,
    contact,
    landed,
    climb: (position.y - here.y) / dt,
  };
}

/** True when a walker would stand at `feet` without overlapping a solid or standing in water. */
function standable(collision: WorldCollision, feet: Vec3): boolean {
  if (collision.waterAt(feet.x, feet.z) || collision.steepUphill?.(feet.x, feet.z)) return false;
  const [overlap] = collision.sweepCapsule(feet, feet, PLAYER.radius, PLAYER.height);
  if (overlap) return false;
  const ceiling = collision.ceiling(feet.x, feet.z, feet.y, feet.y + PLAYER.height);
  return ceiling === null || ceiling >= feet.y + PLAYER.height - 1e-4;
}

/** The walker for a craft that touched down where it is. Null where a walker could not stand. */
export function touchdown(flight: FlightState, collision: WorldCollision, base: PlayerState): PlayerState | null {
  const { x, z } = flight.position;
  const feet = { x, y: collision.surfaceHeight(x, z, flight.position.y - FLIGHT.halfHeight + 0.3), z };
  if (!standable(collision, feet)) return null;
  return walker(base, feet, flight.heading, "ground");
}

function walker(base: PlayerState, feet: Vec3, facing: number, mode: PlayerState["mode"]): PlayerState {
  return {
    ...base,
    position: { ...feet },
    verticalSpeed: 0,
    mode,
    facing,
    anim: mode === "air" ? "fall" : "idle",
    rideAvailable: false,
    mounted: false,
    ride: undefined,
    airJumps: 0,
    charge: 0,
    wallNormalX: undefined,
    wallNormalZ: undefined,
    swingAnchor: undefined,
    rollTime: 0,
  };
}

/**
 * The nearest walkable standing point to a position that came out of flight, searching outward in rings
 * (a roof or a lake below the craft is not a place to land). Falls back to the first point that works at
 * any distance within the bounds, so there is always an answer.
 */
export function safeLanding(
  collision: WorldCollision,
  bounds: Bounds,
  base: PlayerState,
  at: Vec3,
  heading: number,
): PlayerState {
  const cx = clamp(at.x, bounds.minX + 1, bounds.maxX - 1);
  const cz = clamp(at.z, bounds.minZ + 1, bounds.maxZ - 1);
  const ground = (x: number, z: number): Vec3 => ({ x, y: collision.surfaceHeight(x, z), z });
  // The ground under the craft, then rings of growing radius.
  const first = ground(cx, cz);
  if (standable(collision, first) && teleportPlayer(base, cx, cz, collision, bounds) !== base) return walker(base, first, heading, "ground");
  for (let radius = 1.5; radius <= 400; radius += radius < 20 ? 1.5 : 6) {
    const around = Math.max(8, Math.round(radius * 1.2));
    for (let k = 0; k < around; k++) {
      const angle = (k / around) * Math.PI * 2;
      const x = clamp(cx + Math.cos(angle) * radius, bounds.minX + 1, bounds.maxX - 1);
      const z = clamp(cz + Math.sin(angle) * radius, bounds.minZ + 1, bounds.maxZ - 1);
      const feet = ground(x, z);
      if (!standable(collision, feet)) continue;
      // A point the map teleport accepts has headroom and room to walk, not a closed pocket.
      if (teleportPlayer(base, x, z, collision, bounds) !== base) return walker(base, feet, heading, "ground");
    }
  }
  return base;
}
