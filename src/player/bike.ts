import type { Bounds } from "../core/coords.ts";
import type { SweepHit, Vec3, WorldCollision } from "../world/types.ts";

export const BIKE = {
  /** Distance between front and rear contact points (metres). */
  wheelBase: 1.1,
  /** Horizontal collision radius for the frame sweep. */
  radius: 0.4,
  height: 1.1,
  /** Nothing goes faster, even downhill. The network plausibility check relies on this. */
  maxSpeed: 11,
  /** Pedalling fades out toward these speeds: seated, and standing on the pedals. */
  cruiseSpeed: 8,
  sprintSpeed: 11.5,
  driveAccel: 4.8,
  brakeAccel: 9,
  /** Coasting slows by a constant rolling part plus air drag that grows with speed squared. */
  rollingDrag: 0.3,
  airDrag: 0.011,
  /** S held at a standstill walks the bike backwards after this pause. */
  walkBackSpeed: 1.3,
  walkBackAccel: 3,
  walkBackDelay: 0.35,
  /** Below this speed a rider who is not pedalling puts a foot down, so hills never roll them away. */
  footDownSpeed: 0.35,
  /** Share of real gravity felt along a slope, and the steepest slope (as a sine) that counts. */
  slopeGravity: 9,
  maxSlopeSine: 0.3,
  hopSpeed: 4.5,
  gravity: 18,
  groundSnap: 0.35,
  maxSteer: 0.7,
  /** How fast the handlebars and the lean follow, per second. */
  steerRate: 9,
  leanRate: 6,
  /** Sideways acceleration the tyres allow: it widens turns as speed rises. */
  maxLateral: 8,
  maxTurnRate: 2.4,
  /** Turning a stopped bike round on the spot, in radians per second. */
  pivotRate: 1.5,
  maxRoll: 0.45,
  wheelRadius: 0.32,
  /** Metres per turn of the cranks. Equals the avatar's bike stride. */
  pedalTravel: 4,
  /** The ends of the frame are probed this far from the middle, so a wheel stops at a wall too. */
  endReach: 0.72,
  endRadius: 0.15,
} as const;

export interface BikeIntent {
  /** -1..1, positive throttle, negative brake/reverse. */
  drive: number;
  /** -1..1, positive steers right (toward +yaw). */
  steer: number;
  hop: boolean;
  /** Stand on the pedals. */
  sprint?: boolean;
}

/** What the rider's pose may read while mounted (`PlayerState.ride`). */
export interface BikeMotion {
  /** Metres per second; negative while walking the bike backwards. */
  speed: number;
  /** Crank angle in [0, 2π). It stands still while coasting. */
  pedalPhase: number;
  /** Radians of roll; negative leans right. The game already tilts the avatar by this and `pitch`. */
  lean: number;
  pitch: number;
  /** Handlebar position, -1..1, positive to the right. */
  steer: number;
  pedaling: boolean;
  braking: boolean;
  sprinting: boolean;
  airborne: boolean;
}

export interface BikeState {
  /** Frame origin near the rear contact, feet/ground reference. */
  position: Vec3;
  yaw: number;
  speed: number;
  pitch: number;
  roll: number;
  verticalSpeed: number;
  mode: "ground" | "air";
  frontY: number;
  rearY: number;
  /** True when either wheel contact is in water (FEAT-202.3). */
  inWater: boolean;
  /** Handlebar position, -1..1, which follows the steering input. */
  steer: number;
  /** Radians the wheels and cranks have turned. Not wrapped, so frames can be interpolated. */
  wheelAngle: number;
  pedalPhase: number;
  pedaling: boolean;
  braking: boolean;
  sprinting: boolean;
  /** Seconds the brake has been held at a standstill. */
  stillTime: number;
}

export function bikeMotion(bike: BikeState): BikeMotion {
  const turn = Math.PI * 2;
  return {
    speed: bike.speed,
    pedalPhase: ((bike.pedalPhase % turn) + turn) % turn,
    lean: bike.roll,
    pitch: bike.pitch,
    steer: bike.steer,
    pedaling: bike.pedaling,
    braking: bike.braking,
    sprinting: bike.sprinting,
    airborne: bike.mode === "air",
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function wheelPoints(x: number, z: number, yaw: number): { front: { x: number; z: number }; rear: { x: number; z: number } } {
  const half = BIKE.wheelBase * 0.5;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return {
    front: { x: x + sin * half, z: z - cos * half },
    rear: { x: x - sin * half, z: z + cos * half },
  };
}

/** The point `reach` metres along the bike from its middle; negative is toward the back. */
function endPoint(x: number, y: number, z: number, yaw: number, reach: number): Vec3 {
  return { x: x + Math.sin(yaw) * reach, y, z: z - Math.cos(yaw) * reach };
}

/** True when the whole bike, both wheels included, stands clear of walls and props. */
export function bikeFits(collision: WorldCollision, position: Vec3, yaw: number): boolean {
  if (collision.sweepCapsule(position, position, BIKE.radius, BIKE.height).length) return false;
  return [BIKE.endReach, -BIKE.endReach].every((reach) => {
    const end = endPoint(position.x, position.y, position.z, yaw, reach);
    return collision.sweepCapsule(position, end, BIKE.endRadius, BIKE.height).length === 0;
  });
}

/** The walking slope rule: no way onto a steep face, and no way further up from one. */
function climbsFace(from: Vec3, to: Vec3, collision: WorldCollision): boolean {
  const up = collision.steepUphill?.(to.x, to.z);
  if (!up) return false;
  if (!collision.steepUphill?.(from.x, from.z)) return true;
  return (to.x - from.x) * up.x + (to.z - from.z) * up.z > 1e-9 &&
    collision.terrainHeight(to.x, to.z) - collision.terrainHeight(from.x, from.z) > 1e-6;
}

export function createBike(collision: WorldCollision, x: number, z: number, yaw = 0): BikeState {
  const wheels = wheelPoints(x, z, yaw);
  const frontY = collision.surfaceHeight(wheels.front.x, wheels.front.z);
  const rearY = collision.surfaceHeight(wheels.rear.x, wheels.rear.z);
  return {
    position: { x, y: rearY, z },
    yaw,
    speed: 0,
    pitch: Math.atan2(frontY - rearY, BIKE.wheelBase),
    roll: 0,
    verticalSpeed: 0,
    mode: "ground",
    frontY,
    rearY,
    inWater: Boolean(collision.waterAt(wheels.front.x, wheels.front.z) || collision.waterAt(wheels.rear.x, wheels.rear.z)),
    steer: 0,
    wheelAngle: 0,
    pedalPhase: 0,
    pedaling: false,
    braking: false,
    sprinting: false,
    stillTime: 0,
  };
}

/** Whether something stands right in front of the bike's nose or the middle of the frame. */
function blockedAhead(state: BikeState, collision: WorldCollision): boolean {
  const { x, y, z } = state.position;
  const nose = endPoint(x, y, z, state.yaw, BIKE.endReach + 0.15);
  const ahead = endPoint(x, y, z, state.yaw, 0.15);
  return collision.sweepCapsule({ x, y, z }, nose, BIKE.endRadius, BIKE.height).length > 0 ||
    collision.sweepCapsule({ x, y, z }, ahead, BIKE.radius, BIKE.height).length > 0;
}

/** The speed after one step of pedalling, braking, drag and the slope under the wheels. */
function nextSpeed(state: BikeState, drive: number, sprint: boolean, dt: number): { speed: number; stillTime: number } {
  const speed = state.speed;
  if (drive < 0) {
    if (speed > 0) return { speed: Math.max(0, speed + drive * BIKE.brakeAccel * dt), stillTime: 0 };
    const stillTime = state.stillTime + dt;
    if (stillTime < BIKE.walkBackDelay) return { speed: 0, stillTime };
    return { speed: Math.max(drive * BIKE.walkBackSpeed, speed - BIKE.walkBackAccel * dt), stillTime };
  }
  // Rolling backwards: pedalling or letting go stops the walk first.
  if (speed < 0) return { speed: Math.min(0, speed + BIKE.brakeAccel * dt), stillTime: 0 };
  if (drive === 0 && speed < BIKE.footDownSpeed) return { speed: 0, stillTime: 0 };
  const top = sprint ? BIKE.sprintSpeed : BIKE.cruiseSpeed;
  const push = drive * BIKE.driveAccel * (sprint ? 1.2 : 1) * Math.max(0, 1 - (speed / top) ** 3);
  const drag = BIKE.rollingDrag + BIKE.airDrag * speed * speed;
  const slope = state.mode === "ground" ? clamp(Math.sin(state.pitch), -BIKE.maxSlopeSine, BIKE.maxSlopeSine) : 0;
  return { speed: clamp(speed + (push - drag - slope * BIKE.slopeGravity) * dt, 0, BIKE.maxSpeed), stillTime: 0 };
}

/** One fixed step of kinematic two-contact bike motion. */
export function stepBike(
  state: BikeState,
  intent: BikeIntent,
  collision: WorldCollision,
  bounds: Bounds,
  dt: number,
): BikeState {
  const drive = clamp(intent.drive, -1, 1);
  const sprint = Boolean(intent.sprint) && drive > 0;
  const steer = state.steer + (clamp(intent.steer, -1, 1) - state.steer) * Math.min(1, BIKE.steerRate * dt);
  const next = nextSpeed(state, drive, sprint, dt);
  let speed = next.speed;

  let yaw = state.yaw;
  /** Radians per second the ride is turning, which sets the lean. */
  let turning = 0;
  // Pedalling against an obstacle goes nowhere, so the bars turn the bike on the spot as if W were let go.
  const pinned = state.mode === "ground" && drive > 0 && state.speed < 0.5 && blockedAhead(state, collision);
  if (pinned) speed = 0;
  if (state.mode === "ground") {
    if (Math.abs(speed) > 0.05) {
      const asked = (speed * Math.tan(steer * BIKE.maxSteer)) / BIKE.wheelBase;
      const limit = Math.min(BIKE.maxTurnRate, BIKE.maxLateral / Math.abs(speed));
      turning = clamp(asked, -limit, limit);
      yaw += turning * dt;
    } else if ((drive === 0 || pinned) && Math.abs(steer) > 0.05) {
      const pivot = yaw + steer * BIKE.pivotRate * dt;
      if (bikeFits(collision, state.position, pivot)) yaw = pivot;
    }
  }

  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const from = { x: state.position.x, y: state.position.y, z: state.position.z };
  let x = from.x + sin * speed * dt;
  let z = from.z - cos * speed * dt;
  const [hit] = collision.sweepCapsule(from, { x, y: from.y, z }, BIKE.radius, BIKE.height);
  if (hit) {
    x = hit.position.x;
    z = hit.position.z;
    // Kill the speed component into the wall.
    const into = Math.min(0, sin * hit.normal.x + -cos * hit.normal.z);
    speed *= 1 + into;
  }
  x = clamp(x, bounds.minX, bounds.maxX);
  z = clamp(z, bounds.minZ, bounds.maxZ);
  const stay = (): void => {
    x = from.x;
    z = from.z;
    yaw = state.yaw;
    speed = 0;
  };

  // The leading wheel stops at walls too: push the bike back by however far it reaches in.
  const lead = speed < 0 ? -BIKE.endReach : BIKE.endReach;
  const probe = (): { end: Vec3; hit: SweepHit | undefined } => {
    const end = endPoint(x, from.y, z, yaw, lead);
    return { end, hit: collision.sweepCapsule({ x, y: from.y, z }, end, BIKE.endRadius, BIKE.height)[0] };
  };
  const contact = probe();
  if (contact.hit) {
    const { normal, position } = contact.hit;
    const depth = Math.max(0, (position.x - contact.end.x) * normal.x + (position.z - contact.end.z) * normal.z);
    const into = Math.abs(Math.sin(yaw) * normal.x - Math.cos(yaw) * normal.z);
    x += normal.x * depth;
    z += normal.z * depth;
    // Head on stops the bike; a glancing touch only scrubs some speed.
    speed *= into > 0.7 ? 0 : Math.max(0, 1 - into * 6 * dt);
    if (collision.sweepCapsule(from, { x, y: from.y, z }, BIKE.radius, BIKE.height).length || probe().hit) stay();
  }
  if (
    climbsFace(from, { x, y: from.y, z }, collision) ||
    climbsFace(endPoint(from.x, from.y, from.z, state.yaw, lead), endPoint(x, from.y, z, yaw, lead), collision)
  ) stay();

  const wheels = wheelPoints(x, z, yaw);
  const frontY = collision.surfaceHeight(wheels.front.x, wheels.front.z, state.frontY);
  const rearY = collision.surfaceHeight(wheels.rear.x, wheels.rear.z, state.rearY);
  const pitch = Math.atan2(frontY - rearY, BIKE.wheelBase);
  const inWater = Boolean(
    collision.waterAt(wheels.front.x, wheels.front.z) || collision.waterAt(wheels.rear.x, wheels.rear.z),
  );
  // Lean into the turn as far as its speed and tightness call for.
  const lean = clamp(-Math.atan((speed * turning) / 9.81), -BIKE.maxRoll, BIKE.maxRoll);
  const roll = state.roll + (lean - state.roll) * Math.min(1, BIKE.leanRate * dt);
  // Water kills drive and bleeds speed (dismount/prompt is higher-level).
  if (inWater) speed *= Math.max(0, 1 - 3 * dt);

  let mode = state.mode;
  let verticalSpeed = state.verticalSpeed;
  let y = state.position.y;

  if (mode === "ground" && intent.hop) {
    mode = "air";
    verticalSpeed = BIKE.hopSpeed;
  }

  const support = (frontY + rearY) * 0.5;
  if (mode === "ground") {
    if (y - support <= BIKE.groundSnap) y = rearY;
    else mode = "air";
  }
  if (mode === "air") {
    verticalSpeed -= BIKE.gravity * dt;
    y = state.position.y + verticalSpeed * dt;
    if (y <= rearY) {
      y = rearY;
      // Only a real landing costs speed, not the small drops of a downhill.
      if (verticalSpeed < -2) speed *= 0.92;
      verticalSpeed = 0;
      mode = "ground";
    }
  }

  return {
    position: { x, y, z },
    yaw,
    speed,
    pitch,
    roll: mode === "ground" ? roll : state.roll * 0.9,
    verticalSpeed,
    mode,
    frontY,
    rearY,
    inWater,
    steer,
    wheelAngle: state.wheelAngle + (Math.hypot(x - from.x, z - from.z) * Math.sign(speed)) / BIKE.wheelRadius,
    // By distance, like the avatar's pedalling pose, so the cranks and the legs keep the same pace.
    pedalPhase: drive > 0 && speed > 0 && mode === "ground"
      ? state.pedalPhase + (Math.hypot(x - from.x, z - from.z) / BIKE.pedalTravel) * Math.PI * 2
      : state.pedalPhase,
    pedaling: drive > 0 && mode === "ground",
    braking: drive < 0 && speed > 0,
    sprinting: sprint,
    stillTime: next.stillTime,
  };
}
