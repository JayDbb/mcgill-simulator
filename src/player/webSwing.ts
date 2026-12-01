/** FEAT-401.2: Fun Mode web swing target pick and rope constraint. */
import type { Vec3, WorldCollision } from "../world/types.ts";
import { PLAYER } from "./controller.ts";

export interface WebAnchor {
  x: number;
  y: number;
  z: number;
  /** Rest length of the rope when the player attached (metres). */
  length: number;
}

function normalize(x: number, y: number, z: number): Vec3 | null {
  const len = Math.hypot(x, y, z);
  if (len < 1e-6) return null;
  return { x: x / len, y: y / len, z: z / len };
}

/**
 * Score a raycast hit for web attachment: prefer mid-range and points above the feet.
 * Returns null when the hit is invalid.
 */
export function scoreWebHit(
  feet: Vec3,
  hit: { distance: number; point: Vec3 },
  maxDistance: number,
): number | null {
  if (hit.distance < PLAYER.webSwingMinRange || hit.distance > maxDistance) return null;
  if (hit.point.y < feet.y + 0.75) return null;
  const rise = hit.point.y - feet.y;
  const mid = 1 - Math.abs(hit.distance / maxDistance - 0.55);
  return mid * 2 + Math.min(rise, 8) * 0.15;
}

/** Cast a few look rays and pick the best building/terrain attach point ahead. */
export function findWebAnchor(
  collision: WorldCollision,
  feet: Vec3,
  cameraYaw: number,
  maxDistance = PLAYER.webSwingMaxRange,
): WebAnchor | null {
  const eye = { x: feet.x, y: feet.y + PLAYER.height * 0.85, z: feet.z };
  const pitches = [0.15, 0.35, 0.55, -0.05];
  const yaws = [0, 0.12, -0.12, 0.25, -0.25];
  let best: { score: number; point: Vec3 } | null = null;
  for (const yawOff of yaws) {
    const yaw = cameraYaw + yawOff;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    for (const pitch of pitches) {
      const dir = normalize(s, pitch, -c);
      if (!dir) continue;
      const hit = collision.raycast(eye, dir, maxDistance);
      if (!hit) continue;
      const score = scoreWebHit(feet, hit, maxDistance);
      if (score === null) continue;
      const centered = score + (yawOff === 0 ? 0.2 : 0) + (Math.abs(pitch - 0.35) < 0.01 ? 0.1 : 0);
      if (!best || centered > best.score) best = { score: centered, point: hit.point };
    }
  }
  if (!best) return null;
  const length = Math.hypot(best.point.x - feet.x, best.point.y - feet.y, best.point.z - feet.z);
  return { x: best.point.x, y: best.point.y, z: best.point.z, length };
}

/** Integrate one swing/zip step. Returns the constrained feet position and vertical speed. */
export function stepWebSwing(
  feet: Vec3,
  verticalSpeed: number,
  anchor: WebAnchor,
  intent: { forward: number; right: number; sprint: boolean; cameraYaw: number },
  dt: number,
): { position: Vec3; verticalSpeed: number; anchor: WebAnchor } {
  let { x, y, z } = feet;
  let vy = verticalSpeed;
  let rope = anchor.length;

  if (intent.sprint) {
    // Zip: reel toward the anchor while keeping a short rest length.
    const toX = anchor.x - x;
    const toY = anchor.y - y;
    const toZ = anchor.z - z;
    const dist = Math.hypot(toX, toY, toZ);
    const dir = normalize(toX, toY, toZ);
    if (dir && dist > PLAYER.webSwingMinRange) {
      const pull = Math.min(PLAYER.webZipSpeed * dt, dist - PLAYER.webSwingMinRange);
      x += dir.x * pull;
      y += dir.y * pull;
      z += dir.z * pull;
      rope = Math.max(PLAYER.webSwingMinRange, dist - pull);
      vy = dir.y * PLAYER.webZipSpeed * 0.35;
    }
  } else {
    // Swing: gravity plus light camera-relative push, then constrain to the rope sphere.
    const sin = Math.sin(intent.cameraYaw);
    const cos = Math.cos(intent.cameraYaw);
    const pushX = (intent.forward * sin + intent.right * cos) * PLAYER.webSwingPush * dt;
    const pushZ = (-intent.forward * cos + intent.right * sin) * PLAYER.webSwingPush * dt;
    vy -= PLAYER.gravity * dt;
    x += pushX;
    y += vy * dt;
    z += pushZ;
  }

  const dx = x - anchor.x;
  const dy = y - anchor.y;
  const dz = z - anchor.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist > rope && dist > 1e-6) {
    const scale = rope / dist;
    const nx = dx / dist;
    const ny = dy / dist;
    const nz = dz / dist;
    x = anchor.x + dx * scale;
    y = anchor.y + dy * scale;
    z = anchor.z + dz * scale;
    // Remove the outward radial component of velocity.
    const radial = vy * ny;
    if (radial > 0) vy -= radial * ny;
    void nx;
    void nz;
  }

  return {
    position: { x, y, z },
    verticalSpeed: vy,
    anchor: { ...anchor, length: rope },
  };
}
