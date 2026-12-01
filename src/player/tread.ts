import { BIKE, type BikeState } from "./bike.ts";
import type { PlayerState } from "./controller.ts";

/** Contact samples for procedural grass tread uniforms (FEAT-202.5). */
export interface TreadSample {
  x: number;
  z: number;
  /** 0..1 strength hint for the shader. */
  strength: number;
}

function wheelContacts(bike: BikeState): TreadSample[] {
  const half = BIKE.wheelBase * 0.5;
  const sin = Math.sin(bike.yaw);
  const cos = Math.cos(bike.yaw);
  const moving = Math.min(1, Math.abs(bike.speed) / BIKE.maxSpeed);
  return [
    { x: bike.position.x + sin * half, z: bike.position.z - cos * half, strength: moving },
    { x: bike.position.x - sin * half, z: bike.position.z + cos * half, strength: moving },
  ];
}

function footContact(player: PlayerState): TreadSample[] {
  if (player.mounted || player.mode !== "ground") return [];
  const strength = player.anim === "run" ? 1 : player.anim === "walk" ? 0.6 : 0;
  if (strength <= 0) return [];
  return [{ x: player.position.x, z: player.position.z, strength }];
}

/** Up to four xz samples: bike wheels and/or feet. Codex/Brik bind these to grass uniforms. */
export function grassTreadSamples(player: PlayerState, bike: BikeState | null): TreadSample[] {
  const samples: TreadSample[] = [];
  if (player.mounted && bike) samples.push(...wheelContacts(bike));
  else samples.push(...footContact(player));
  return samples.slice(0, 4);
}

/**
 * The two wheel contacts in packed tread samples, or null on foot: only a bike presses two places
 * at once. A bike standing still presses neither.
 */
export function wheelsDown(packed: Float32Array): { x: number; z: number }[] | null {
  if (!(packed[2]! > 0 && packed[5]! > 0)) return null;
  return [{ x: packed[0]!, z: packed[1]! }, { x: packed[3]!, z: packed[4]! }];
}

/** Convenience: pack into a flat Float32Array [x,z,strength, ...] for uniform upload. */
export function grassTreadUniform(player: PlayerState, bike: BikeState | null): Float32Array {
  const out = new Float32Array(12);
  const samples = grassTreadSamples(player, bike);
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!;
    out[i * 3] = s.x;
    out[i * 3 + 1] = s.z;
    out[i * 3 + 2] = s.strength;
  }
  return out;
}
