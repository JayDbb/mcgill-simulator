import type { Bounds } from "../core/coords.ts";
import { cleanActivity } from "./poseActivity.ts";
import type { AnimClip, MoveMode, PlayerState } from "./controller.ts";

/** Wire size of one quantized pose snapshot (bytes). */
export const POSE_BYTES = 16;

const MODES: MoveMode[] = ["ground", "air", "climb", "wallrun"];
const ANIMS: AnimClip[] = ["idle", "walk", "run", "jump", "fall", "climb", "land", "bike"];

function quantize(value: number, min: number, max: number, bits: number): number {
  const maxCode = (1 << bits) - 1;
  const t = (value - min) / Math.max(max - min, 1e-6);
  return Math.max(0, Math.min(maxCode, Math.round(t * maxCode)));
}

function dequantize(code: number, min: number, max: number, bits: number): number {
  const maxCode = (1 << bits) - 1;
  return min + (code / maxCode) * (max - min);
}

/**
 * Pack a player pose into a 16-byte binary snapshot for multiplayer (FEAT-301.2).
 * Layout: x u16, z u16, y u16, yaw u16, flags u8, pad u8, verticalSpeed i16, activity u8
 * (poseActivity.ts; old clients send 0), reserved u8, unused u16.
 */
export function encodePose(state: PlayerState, bounds: Bounds, activity = 0): Uint8Array {
  const out = new Uint8Array(POSE_BYTES);
  const view = new DataView(out.buffer);
  view.setUint16(0, quantize(state.position.x, bounds.minX, bounds.maxX, 16), true);
  view.setUint16(2, quantize(state.position.z, bounds.minZ, bounds.maxZ, 16), true);
  // y: -50..150 m covers the pack's terrain, about -14 to 122 m relative to the origin
  view.setUint16(4, quantize(state.position.y, -50, 150, 16), true);
  const yaw = ((state.facing % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  view.setUint16(6, quantize(yaw, 0, Math.PI * 2, 16), true);
  // Roll/hang are local-only extras beyond the four wire mode slots.
  const wireMode: MoveMode =
    state.mode === "roll" ? "ground" : state.mode === "hang" ? "climb" : state.mode;
  const modeBits = Math.max(0, MODES.indexOf(wireMode));
  const animBits = Math.max(0, ANIMS.indexOf(state.anim));
  const flags =
    (modeBits & 0b11) |
    ((animBits & 0b1111) << 2) |
    (state.mounted ? 1 << 6 : 0) |
    (state.rideAvailable ? 1 << 7 : 0);
  view.setUint8(8, flags);
  view.setUint8(9, 0);
  view.setInt16(10, Math.max(-32768, Math.min(32767, Math.round(state.verticalSpeed * 100))), true);
  view.setUint8(12, cleanActivity(activity));
  view.setUint8(13, 0);
  view.setUint16(14, 0, true);
  return out;
}

/** Decode a pose snapshot. Returns null when the buffer is the wrong size. */
export function decodePose(bytes: Uint8Array, bounds: Bounds): Omit<PlayerState, never> | null {
  if (bytes.byteLength < POSE_BYTES) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const flags = view.getUint8(8);
  const mode = MODES[flags & 0b11] ?? "ground";
  const anim = ANIMS[(flags >> 2) & 0b1111] ?? "idle";
  return {
    position: {
      x: dequantize(view.getUint16(0, true), bounds.minX, bounds.maxX, 16),
      y: dequantize(view.getUint16(4, true), -50, 150, 16),
      z: dequantize(view.getUint16(2, true), bounds.minZ, bounds.maxZ, 16),
    },
    facing: dequantize(view.getUint16(6, true), 0, Math.PI * 2, 16),
    verticalSpeed: view.getInt16(10, true) / 100,
    mode,
    anim,
    mounted: Boolean(flags & (1 << 6)),
    rideAvailable: Boolean(flags & (1 << 7)),
    airJumps: 0,
    charge: 0,
  };
}

/** The activity code of a pose frame; unknown codes read as 0 (none). */
export function decodeActivity(bytes: Uint8Array): number {
  return bytes.byteLength < POSE_BYTES ? 0 : cleanActivity(bytes[12]!);
}
