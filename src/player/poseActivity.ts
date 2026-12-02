/**
 * The activity code of a pose frame (byte 12 of the 16-byte snapshot, poseCodec.ts), shared by the
 * client (what to send, how to draw a peer) and the server (which top speed to allow).
 * Constants and pure helpers only, so Node can import this file directly.
 * Old clients send 0 and ignore the byte on receive.
 */
import { SKI } from "../activities/ski.ts";
import { SLED } from "../activities/sled.ts";
import { FLIGHT } from "./flight.ts";

export const ACTIVITY = {
  none: 0,
  sled: 1,
  skiDownhill: 2,
  skiCrossCountry: 3,
  fly: 4,
  glider: 5,
  tennis: 6,
  wave: 7,
  cheer: 8,
  sit: 9,
  angel: 10,
  throwing: 11,
  packing: 12,
} as const;
export type ActivityName = keyof typeof ACTIVITY;
/** Highest code that exists; anything above is dropped by the server. */
export const ACTIVITY_MAX = 12;

export function isActivityCode(code: number): boolean {
  return Number.isInteger(code) && code >= 0 && code <= ACTIVITY_MAX;
}

/** Unknown codes read as none, so a newer client never breaks an older one. */
export function cleanActivity(code: number): number {
  return isActivityCode(code) ? code : ACTIVITY.none;
}

/** Top speed in m/s an activity moves at on its own (before the server's latency margin); 0 adds nothing. */
export function activityTopSpeed(code: number): number {
  switch (code) {
    case ACTIVITY.sled:
      return SLED.maxSpeed;
    case ACTIVITY.skiDownhill:
    case ACTIVITY.skiCrossCountry:
      return SKI.maxSpeed;
    case ACTIVITY.fly:
      return FLIGHT.maxSpeed;
    default:
      return 0;
  }
}

/** The emote kinds that have a code. */
export const EMOTE_ACTIVITY = {
  wave: ACTIVITY.wave,
  cheer: ACTIVITY.cheer,
  sit: ACTIVITY.sit,
  angel: ACTIVITY.angel,
} as const;
