import type { Bounds } from "../core/coords.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";
import type { BikeMotion } from "./bike.ts";
import { stepGlider } from "./glider.ts";
import { findWebAnchor, stepWebSwing, type WebAnchor } from "./webSwing.ts";

export const PLAYER = {
  radius: 0.35,
  height: 1.75,
  walkSpeed: 3.2,
  sprintSpeed: 7,
  jumpSpeed: 5.5,
  gravity: 18,
  /** Largest drop that keeps the feet on the ground while walking downhill. */
  groundSnap: 0.3,
  /** Auto step-up height for curbs and stair risers (metres). */
  stepHeight: 0.45,
  /** Auto-climb height for taller ledges still treated as walkable vaults (metres). */
  climbHeight: 1.1,
  /** Extra air jumps granted when Fun Mode double-jump is enabled (FEAT-401.4). */
  doubleJumpCount: 1,
  /** Seconds to reach full charge jump (FEAT-401.7). */
  chargeJumpTime: 0.85,
  /** Extra launch multiplier at full charge (1 → +100% jumpSpeed). */
  chargeJumpBoost: 1,
  /** Gravity scale while wall-running (FEAT-401.3). */
  wallRunGravity: 0.35,
  /** Horizontal kick-off speed from a wall run. */
  wallRunKick: 4.5,
  /** Max web attach range (FEAT-401.2). */
  webSwingMaxRange: 18,
  /** Min distance to keep from an attach point. */
  webSwingMinRange: 2.5,
  /** Zip reel speed while sprinting on a web. */
  webZipSpeed: 14,
  /** Lateral push while swinging. */
  webSwingPush: 5,
  /** Timed dodge-roll duration (FEAT-401.8). */
  rollDuration: 0.4,
  /** Horizontal speed while rolling. */
  rollSpeed: 9.5,
  /** Vertical window above the hands for automatic ledge grab (FEAT-401.6). */
  ledgeGrabReach: 0.55,
  /** How far ahead of the capsule to probe for a ledge lip. */
  ledgeGrabForward: 0.55,
} as const;

/** Optional Fun Mode ability flags for stepPlayer (defaults all off). */
export interface PlayerAbilities {
  doubleJump?: boolean;
  chargeJump?: boolean;
  wallRun?: boolean;
  webSwing?: boolean;
  glider?: boolean;
  roll?: boolean;
  ledgeGrab?: boolean;
}

export interface MoveIntent {
  /** -1..1, positive is camera-forward. */
  forward: number;
  /** -1..1, positive is camera-right. */
  right: number;
  sprint: boolean;
  jump: boolean;
  /** Fun Mode charge jump hold (SPEC §5.4 default C). */
  chargeJump?: boolean;
  /** Fun Mode web swing hold (SPEC §5.4 default R). */
  webSwing?: boolean;
  /** Fun Mode glider hold (SPEC §5.4 default X). */
  glider?: boolean;
  /** Fun Mode dodge roll (FEAT-401.8). */
  roll?: boolean;
  /** Fun Mode: release a ledge hang (SPEC §5.4 default C). */
  releaseLedge?: boolean;
  /** Radians. 0 faces north (-z); positive turns toward east. */
  cameraYaw: number;
}

export type MoveMode = "ground" | "air" | "climb" | "wallrun" | "roll" | "hang";

/** Placeholder clip ids for FEAT-103.7 / FEAT-205.1. Codex selects meshes from this. */
export type AnimClip = "idle" | "walk" | "run" | "jump" | "fall" | "climb" | "land" | "bike";

export interface PlayerState {
  position: Vec3;
  verticalSpeed: number;
  mode: MoveMode;
  /** Same convention as cameraYaw. */
  facing: number;
  /** Which placeholder locomotion clip should play this frame. */
  anim: AnimClip;
  /** True when a bike is in range to mount (Codex shows the Ride prompt). */
  rideAvailable: boolean;
  /** True while the player is controlling the bicycle. */
  mounted: boolean;
  /** Speed, pedal phase and lean while mounted, for the rider's pose. Absent on foot. */
  ride?: BikeMotion;
  /** Remaining mid-air jumps; refreshed on landing when doubleJump is enabled. */
  airJumps: number;
  /** 0..1 charge for Fun Mode charge jump (FEAT-401.7). Omitted means 0. */
  charge?: number;
  /** Horizontal wall normal while wall-running (FEAT-401.3). */
  wallNormalX?: number;
  wallNormalZ?: number;
  /** Active web-swing attach point (FEAT-401.2). Omitted when free. */
  swingAnchor?: WebAnchor;
  /** Seconds remaining in a dodge roll (FEAT-401.8). */
  rollTime?: number;
}

function clampAxis(value: number): number {
  if (value > 1) return 1;
  if (value < -1) return -1;
  return value;
}

export function createPlayer(collision: WorldCollision, x: number, z: number, facing = 0): PlayerState {
  return {
    position: { x, y: collision.surfaceHeight(x, z), z },
    verticalSpeed: 0,
    mode: "ground",
    facing,
    anim: "idle",
    rideAvailable: false,
    mounted: false,
    airJumps: 0,
    charge: 0,
  };
}

/** Metres above the ground that clear every roof; surface-model heights reach well past 100 m. */
const SKY = 250;

/** Square metres a teleport destination must connect to on foot, so it is not a closed pocket. */
const TELEPORT_ROOM = 600;

/** How far a teleport into water searches for dry ground, in metres. */
const WATER_SNAP = 30;

/** Flood fill on a one-metre grid until there is enough room or nowhere left to go. */
function hasRoom(collision: WorldCollision, x: number, z: number, bounds: Bounds): boolean {
  const cells: [number, number][] = [[0, 0]];
  const seen = new Set(["0,0"]);
  const feet = (i: number, j: number): Vec3 => ({ x: x + i, y: collision.surfaceHeight(x + i, z + j), z: z + j });
  for (let head = 0; head < cells.length && cells.length < TELEPORT_ROOM; head++) {
    const [i, j] = cells[head]!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [a, b] = [i + di, j + dj];
      if (seen.has(`${a},${b}`)) continue;
      if (x + a < bounds.minX || x + a > bounds.maxX || z + b < bounds.minZ || z + b > bounds.maxZ) continue;
      if (collision.steepUphill?.(x + a, z + b)) continue;
      if (collision.sweepCapsule(feet(i, j), feet(a, b), PLAYER.radius, PLAYER.height).length > 0) continue;
      seen.add(`${a},${b}`);
      cells.push([a, b]);
    }
  }
  return cells.length >= TELEPORT_ROOM;
}

/**
 * Snap to a walkable destination for map teleport (FEAT-105.5).
 * Returns the original state when the point is out of bounds, lacks headroom, sits under a solid (inside a footprint),
 * is on ground too steep to walk on, or is shut in by walls and such ground.
 */
export function teleportPlayer(
  state: PlayerState,
  x: number,
  z: number,
  collision: WorldCollision,
  bounds: Bounds,
): PlayerState {
  if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return state;
  // Water is not a place to stand: land on the nearest dry spot instead, searching outward from the point.
  if (collision.waterAt(x, z)) {
    for (let radius = 0.5; radius <= WATER_SNAP; radius += 0.5) {
      for (let k = 0; k < 24; k++) {
        const angle = (k / 24) * Math.PI * 2;
        const [dx, dz] = [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius];
        if (collision.waterAt(dx, dz)) continue;
        const moved = teleportPlayer(state, dx, dz, collision, bounds);
        if (moved !== state) return moved;
      }
    }
    return state;
  }
  // Ground too steep to walk on is not a walkable destination.
  if (collision.steepUphill?.(x, z)) return state;
  const y = collision.surfaceHeight(x, z);
  if (!hasHeadroom(collision, x, z, y, 0)) return state;
  // A roof (or other hit) above the walkable surface means the xz sits under solid geometry.
  const fromSky = collision.raycast({ x, y: y + SKY, z }, { x: 0, y: -1, z: 0 }, SKY);
  if (fromSky && fromSky.point.y > y + 0.1) return state;
  const feet = { x, y, z };
  const [overlap] = collision.sweepCapsule(feet, feet, PLAYER.radius, PLAYER.height);
  // Any contact rejects. In a wedge it cannot resolve, a wall hit keeps the queried position.
  if (overlap) return state;
  if (!hasRoom(collision, x, z, bounds)) return state;
  return {
    position: { x, y, z },
    verticalSpeed: 0,
    mode: "ground",
    facing: state.facing,
    anim: "idle",
    rideAvailable: false,
    mounted: false,
    airJumps: 0,
    charge: 0,
    swingAnchor: undefined,
  };
}

/** True when the raised capsule fits under any ceiling along the vertical span. */
function hasHeadroom(collision: WorldCollision, x: number, z: number, feet: number, rise: number): boolean {
  const top = feet + PLAYER.height + rise;
  const ceiling = collision.ceiling(x, z, feet, top);
  return ceiling === null || ceiling >= top - 1e-4;
}

/**
 * Try to clear a blocking ledge by rising up to `maxRise` and re-sweeping.
 * Requires `surfaceHeight(..., fromY)` to report the ledge top when the feet are raised.
 */
function tryElevate(
  from: Vec3,
  desired: Vec3,
  collision: WorldCollision,
  maxRise: number,
): { position: Vec3; rise: number } | null {
  if (maxRise <= 1e-6) return null;
  if (!hasHeadroom(collision, from.x, from.z, from.y, maxRise)) return null;

  const raisedFrom = { x: from.x, y: from.y + maxRise, z: from.z };
  const raisedTo = { x: desired.x, y: from.y + maxRise, z: desired.z };
  const [blocked] = collision.sweepCapsule(raisedFrom, raisedTo, PLAYER.radius, PLAYER.height);
  if (blocked) return null;

  const surface = collision.surfaceHeight(raisedTo.x, raisedTo.z, from.y + maxRise);
  if (surface <= from.y + 1e-3 || surface > from.y + maxRise + 1e-3) return null;
  if (!hasHeadroom(collision, raisedTo.x, raisedTo.z, surface, 0)) return null;

  return { position: { x: raisedTo.x, y: surface, z: raisedTo.z }, rise: surface - from.y };
}

/** Probe for a hangable lip ahead of the facing direction while falling (FEAT-401.6). */
function findLedgeGrab(
  position: Vec3,
  facing: number,
  collision: WorldCollision,
): { x: number; y: number; z: number } | null {
  const sin = Math.sin(facing);
  const cos = Math.cos(facing);
  const probeX = position.x + sin * PLAYER.ledgeGrabForward;
  const probeZ = position.z - cos * PLAYER.ledgeGrabForward;
  const lip = collision.surfaceHeight(probeX, probeZ, position.y + PLAYER.height);
  const handY = position.y + PLAYER.height * 0.85;
  if (lip < handY || lip > handY + PLAYER.ledgeGrabReach) return null;
  if (!hasHeadroom(collision, probeX, probeZ, lip, 0)) return null;
  // Must be a real step up from current feet, not flat ground.
  if (lip <= position.y + PLAYER.stepHeight) return null;
  return {
    x: probeX - sin * PLAYER.radius,
    y: lip - PLAYER.height * 0.85,
    z: probeZ + cos * PLAYER.radius,
  };
}

/**
 * Keeps a move off ground too steep to walk on, sliding along the edge of the face. It
 * works downward as well as up: walking down a face that cannot be walked up would leave
 * the player trapped at the bottom of a pit. Someone who is already on a face may leave
 * it downward or level. The same applies in the air, so jumping cannot get round it.
 */
function limitSlope(from: Vec3, to: Vec3, collision: WorldCollision): Vec3 {
  const onFace = !!collision.steepUphill?.(from.x, from.z);
  /** The uphill direction of the face at `point` when moving there is not allowed. */
  const barred = (point: Vec3): { x: number; z: number } | null => {
    const up = collision.steepUphill?.(point.x, point.z) ?? null;
    if (!up || !onFace) return up;
    const into = (point.x - from.x) * up.x + (point.z - from.z) * up.z;
    const rise = collision.terrainHeight(point.x, point.z) - collision.terrainHeight(from.x, from.z);
    return into > 1e-9 && rise > 1e-6 ? up : null;
  };
  const up = barred(to);
  if (!up) return to;
  const into = (to.x - from.x) * up.x + (to.z - from.z) * up.z;
  // Along the face's contour first; where its edge is not level, along one axis.
  const slides = [
    { x: to.x - into * up.x, y: to.y, z: to.z - into * up.z },
    { x: to.x, y: to.y, z: from.z },
    { x: from.x, y: to.y, z: to.z },
  ];
  return slides.find((slid) => !barred(slid) &&
    collision.sweepCapsule(from, slid, PLAYER.radius, PLAYER.height).length === 0) ?? { ...from };
}

/** One fixed simulation step of the kinematic capsule. Deterministic for equal inputs. */
export function stepPlayer(
  state: PlayerState,
  intent: MoveIntent,
  collision: WorldCollision,
  bounds: Bounds,
  dt: number,
  abilities: PlayerAbilities = {},
): PlayerState {
  let forward = clampAxis(intent.forward);
  let right = clampAxis(intent.right);
  let rollTime = abilities.roll ? (state.rollTime ?? 0) : 0;
  const canStartRoll = state.mode === "ground" || state.mode === "climb";
  let rolling = Boolean(abilities.roll && (state.mode === "roll" || (intent.roll && canStartRoll)));
  if (rolling && rollTime <= 0 && intent.roll && canStartRoll) {
    rollTime = PLAYER.rollDuration;
  }
  if (rolling && rollTime > 0) {
    // Keep rolling along camera forward when the stick is neutral.
    if (Math.hypot(forward, right) < 0.1) {
      forward = 1;
      right = 0;
    }
    rollTime = Math.max(0, rollTime - dt);
  } else {
    rolling = false;
    rollTime = 0;
  }
  const length = Math.hypot(forward, right);
  const scale = length > 1 ? 1 / length : 1;
  const speed = rolling ? PLAYER.rollSpeed : intent.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const sin = Math.sin(intent.cameraYaw);
  const cos = Math.cos(intent.cameraYaw);
  let moveX = (forward * sin + right * cos) * scale * speed * dt;
  let moveZ = (-forward * cos + right * sin) * scale * speed * dt;

  const from = state.position;
  const previousMode = state.mode;
  let facing = state.facing;
  // Deployment starts only from ordinary freefall. Other traversal modes own their physics.
  const gliding = Boolean(abilities.glider && intent.glider && state.mode === "air");
  if (gliding) {
    const drift = stepGlider(state.verticalSpeed, facing, PLAYER.gravity, dt);
    moveX += drift.moveX;
    moveZ += drift.moveZ;
  }

  // FEAT-401.6: hang holds still; jump mounts the lip; releaseLedge drops.
  if (state.mode === "hang") {
    if (intent.releaseLedge) {
      return {
        ...state,
        mode: "air",
        verticalSpeed: Math.min(state.verticalSpeed, 0),
        anim: "fall",
        facing,
        rollTime: 0,
        swingAnchor: undefined,
      };
    }
    if (intent.jump) {
      // Hang pose sits just outside the face; remount by probing forward onto the lip.
      const sinF = Math.sin(facing);
      const cosF = Math.cos(facing);
      const probeX = from.x + sinF * PLAYER.ledgeGrabForward;
      const probeZ = from.z - cosF * PLAYER.ledgeGrabForward;
      const lip = collision.surfaceHeight(probeX, probeZ, from.y + PLAYER.height);
      return {
        ...state,
        position: { x: probeX, y: lip, z: probeZ },
        mode: "ground",
        verticalSpeed: 0,
        anim: "climb",
        airJumps: 0,
        facing,
        rollTime: 0,
        swingAnchor: undefined,
      };
    }
    return {
      ...state,
      mode: "hang",
      verticalSpeed: 0,
      anim: "climb", // stand-in until render adds a hang clip
      facing,
      rollTime: 0,
      swingAnchor: undefined,
    };
  }

  // FEAT-401.2: web swing / zip replaces normal stepping while attached.
  let swingAnchor = abilities.webSwing && intent.webSwing
    ? (state.swingAnchor ?? findWebAnchor(collision, from, intent.cameraYaw) ?? undefined)
    : undefined;
  if (swingAnchor) {
    const swung = stepWebSwing(
      from,
      state.verticalSpeed,
      swingAnchor,
      {
        forward,
        right,
        sprint: intent.sprint,
        cameraYaw: intent.cameraYaw,
      },
      dt,
    );
    let position = {
      x: Math.max(bounds.minX, Math.min(bounds.maxX, swung.position.x)),
      y: swung.position.y,
      z: Math.max(bounds.minZ, Math.min(bounds.maxZ, swung.position.z)),
    };
    let verticalSpeed = swung.verticalSpeed;
    swingAnchor = swung.anchor;
    let mode: MoveMode = "air";
    const [blocked] = collision.sweepCapsule(from, position, PLAYER.radius, PLAYER.height);
    if (blocked) position = blocked.position;
    const landing = collision.surfaceHeight(position.x, position.z, position.y);
    if (position.y <= landing) {
      position.y = landing;
      verticalSpeed = 0;
      mode = "ground";
      swingAnchor = undefined;
    }
    if (intent.jump) {
      swingAnchor = undefined;
      verticalSpeed = Math.max(verticalSpeed, PLAYER.jumpSpeed * 0.65);
      mode = "air";
    }
    return {
      position,
      verticalSpeed,
      mode,
      facing: Math.atan2(
        swingAnchor ? swingAnchor.x - position.x : moveX,
        swingAnchor ? -(swingAnchor.z - position.z) : -moveZ,
      ),
      anim: mode === "ground" ? "land" : "jump",
      rideAvailable: state.rideAvailable,
      mounted: false,
      airJumps: state.airJumps,
      charge: 0,
      swingAnchor,
    };
  }

  let position = { x: from.x + moveX, y: from.y, z: from.z + moveZ };
  let mode: MoveMode = state.mode === "climb" ? "ground" : state.mode === "roll" ? "ground" : state.mode;
  if (rolling) mode = "roll";
  let steppedRise = 0;

  const grounded = mode === "ground" || mode === "roll";
  const [hit] = collision.sweepCapsule(from, position, PLAYER.radius, PLAYER.height);
  if (hit) {
    const desired = { x: from.x + moveX, y: from.y, z: from.z + moveZ };
    const step = grounded ? tryElevate(from, desired, collision, PLAYER.stepHeight) : null;
    const climb = grounded && !step ? tryElevate(from, desired, collision, PLAYER.climbHeight) : null;
    const elevated = step ?? climb;
    if (elevated) {
      position = elevated.position;
      steppedRise = elevated.rise;
      if (!step && climb) mode = "climb";
    } else {
      // Slide: keep the part of the remaining motion that does not push into the wall.
      const remainingX = position.x - hit.position.x;
      const remainingZ = position.z - hit.position.z;
      const into = Math.min(0, remainingX * hit.normal.x + remainingZ * hit.normal.z);
      const slid = {
        x: hit.position.x + remainingX - into * hit.normal.x,
        y: from.y,
        z: hit.position.z + remainingZ - into * hit.normal.z,
      };
      const [second] = collision.sweepCapsule(hit.position, slid, PLAYER.radius, PLAYER.height);
      position = second ? second.position : slid;
    }
  }
  const boundedX = Math.max(bounds.minX, Math.min(bounds.maxX, position.x));
  const boundedZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, position.z));
  if (boundedX !== position.x || boundedZ !== position.z) {
    const edge = { x: boundedX, y: position.y, z: boundedZ };
    // A footprint can cross the boundary, so the clamped point needs its own collision test.
    if (collision.sweepCapsule(from, edge, PLAYER.radius, PLAYER.height).length === 0) position = edge;
    else {
      position = { ...from };
      steppedRise = 0;
      mode = state.mode === "climb" ? "ground" : state.mode;
    }
  }

  const limited = limitSlope(from, position, collision);
  if (limited !== position) {
    position = limited;
    steppedRise = 0;
    mode = state.mode === "climb" ? "ground" : state.mode;
  }

  let verticalSpeed = state.verticalSpeed;
  let airJumps = state.airJumps;
  let charge = state.charge ?? 0;
  if (abilities.chargeJump && (mode === "ground" || mode === "climb")) {
    if (intent.chargeJump) {
      charge = Math.min(1, charge + dt / PLAYER.chargeJumpTime);
    } else if (charge > 0.05) {
      mode = "air";
      verticalSpeed = PLAYER.jumpSpeed * (1 + charge * PLAYER.chargeJumpBoost);
      airJumps = abilities.doubleJump ? PLAYER.doubleJumpCount : 0;
      charge = 0;
    } else {
      charge = 0;
    }
  } else {
    charge = 0;
  }
  if ((mode === "ground" || mode === "roll") && intent.jump && !intent.chargeJump) {
    mode = "air";
    verticalSpeed = PLAYER.jumpSpeed;
    airJumps = abilities.doubleJump ? PLAYER.doubleJumpCount : 0;
    charge = 0;
    rollTime = 0;
    rolling = false;
  } else if (mode === "air" && intent.jump && abilities.doubleJump && airJumps > 0) {
    verticalSpeed = PLAYER.jumpSpeed;
    airJumps -= 1;
  }

  // Prefer the post-step feet height so roof-aware surfaceHeight can keep the ledge.
  const probeY = steppedRise > 0 ? position.y : from.y;
  const ground = collision.surfaceHeight(position.x, position.z, probeY);
  if (mode === "ground" || mode === "climb" || mode === "roll") {
    if (steppedRise > 0) {
      // Already snapped onto the ledge top by tryElevate.
      position.y = ground;
    } else if (from.y - ground <= PLAYER.groundSnap) {
      position.y = ground;
      if (mode === "climb") mode = "ground";
    } else {
      // Ledge drop beyond snap: fall instead of sticking to the old height.
      mode = "air";
      rollTime = 0;
      rolling = false;
    }
  }
  let wallNormalX = state.wallNormalX;
  let wallNormalZ = state.wallNormalZ;

  // FEAT-401.3: attach to a near-vertical wall while sprinting in air; jump kicks off.
  if (abilities.wallRun && (mode === "air" || mode === "wallrun") && intent.sprint) {
    const contact =
      hit && Math.abs(hit.normal.y) < 0.35
        ? hit
        : collision.sweepCapsule(
            position,
            {
              x: position.x + Math.sin(intent.cameraYaw) * 0.55,
              y: position.y,
              z: position.z - Math.cos(intent.cameraYaw) * 0.55,
            },
            PLAYER.radius,
            PLAYER.height,
          )[0];
    const hasContact = Boolean(contact && Math.abs(contact.normal.y) < 0.35);
    if (hasContact && contact) {
      mode = "wallrun";
      wallNormalX = contact.normal.x;
      wallNormalZ = contact.normal.z;
    } else if (mode === "wallrun" && wallNormalX !== undefined && wallNormalZ !== undefined) {
      // Keep the last contact briefly so a one-frame miss does not drop the run.
      mode = "wallrun";
    } else if (mode === "wallrun") {
      mode = "air";
      wallNormalX = undefined;
      wallNormalZ = undefined;
    }
    if (mode === "wallrun" && intent.jump && wallNormalX !== undefined && wallNormalZ !== undefined) {
      const nx = wallNormalX;
      const nz = wallNormalZ;
      mode = "air";
      verticalSpeed = PLAYER.jumpSpeed;
      position = {
        x: position.x + nx * PLAYER.wallRunKick * dt * 12,
        y: position.y,
        z: position.z + nz * PLAYER.wallRunKick * dt * 12,
      };
      wallNormalX = undefined;
      wallNormalZ = undefined;
    }
  } else if (mode === "wallrun") {
    mode = "air";
    wallNormalX = undefined;
    wallNormalZ = undefined;
  }

  if (mode === "air" || mode === "wallrun") {
    if (mode === "air" && gliding) {
      verticalSpeed = stepGlider(verticalSpeed, facing, PLAYER.gravity, dt).verticalSpeed;
    } else {
      const gravity = mode === "wallrun" ? PLAYER.gravity * PLAYER.wallRunGravity : PLAYER.gravity;
      verticalSpeed -= gravity * dt;
    }
    // A jump on the same step as a step-up leaves from the ledge, not from below it.
    const takeoff = steppedRise > 0 ? position.y : from.y;
    let newY = takeoff + verticalSpeed * dt;
    // Capsule head against ceilings: stop upward motion and keep the body below the plane.
    const spanLow = Math.min(takeoff, newY);
    const spanHigh = Math.max(takeoff, newY) + PLAYER.height;
    const ceiling = collision.ceiling(position.x, position.z, spanLow, spanHigh);
    if (ceiling !== null && newY + PLAYER.height > ceiling) {
      newY = ceiling - PLAYER.height;
      if (verticalSpeed > 0) verticalSpeed = 0;
    }
    position.y = newY;
    const landing = collision.surfaceHeight(position.x, position.z, position.y);
    if (position.y <= landing) {
      position.y = landing;
      verticalSpeed = 0;
      airJumps = 0;
      wallNormalX = undefined;
      wallNormalZ = undefined;
      // Landing roll: Fun Mode roll on touchdown uses the crouched land clip as a stand-in.
      if (abilities.roll && intent.roll) {
        mode = "roll";
        rollTime = PLAYER.rollDuration;
        rolling = true;
      } else {
        mode = "ground";
      }
    } else if (abilities.ledgeGrab && mode === "air" && verticalSpeed <= 0) {
      const grabFacing = Math.hypot(moveX, moveZ) > 1e-6 ? Math.atan2(moveX, -moveZ) : state.facing;
      const grab = findLedgeGrab(position, grabFacing, collision);
      if (grab) {
        position = grab;
        mode = "hang";
        verticalSpeed = 0;
        facing = grabFacing;
        wallNormalX = undefined;
        wallNormalZ = undefined;
      }
    }
  }

  if (mode === "roll" && rollTime <= 0) {
    mode = "ground";
    rolling = false;
  }

  const moved = Math.hypot(moveX, moveZ) > 1e-6;
  if (moved && mode !== "hang") facing = Math.atan2(moveX, -moveZ);
  const landed = mode === "ground" && (previousMode === "air" || previousMode === "climb" || previousMode === "wallrun" || previousMode === "roll" || previousMode === "hang");
  let anim: AnimClip;
  if (mode === "hang") anim = "climb"; // stand-in until render adds a hang clip
  else if (mode === "climb") anim = "climb";
  else if (mode === "wallrun") anim = "run"; // stand-in until render adds a wallrun clip
  else if (mode === "roll") anim = "land"; // stand-in crouched roll until render adds a roll clip
  else if (mode === "air") anim = verticalSpeed > 0.4 ? "jump" : "fall";
  else if (landed) anim = "land";
  else if (!moved) anim = "idle";
  else anim = intent.sprint ? "run" : "walk";

  return {
    position,
    verticalSpeed,
    mode,
    facing,
    anim: state.mounted ? "bike" : anim,
    rideAvailable: state.rideAvailable,
    mounted: state.mounted,
    airJumps,
    charge,
    wallNormalX,
    wallNormalZ,
    swingAnchor: undefined,
    rollTime: rolling || mode === "roll" ? rollTime : 0,
  };
}
