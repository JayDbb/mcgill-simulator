/** Activity-aware movement plausibility and the activity byte of the pose frame (FEAT-301.3). */
import { describe, expect, it } from "vitest";
import { SKI } from "../src/activities/ski.ts";
import { SLED } from "../src/activities/sled.ts";
import { campusBounds } from "../src/core/coords.ts";
import { PLAYER, type PlayerState } from "../src/player/controller.ts";
import { FLIGHT } from "../src/player/flight.ts";
import { checkMovementPlausibility, type PoseSample } from "../src/player/plausibility.ts";
import { ACTIVITY, ACTIVITY_MAX, activityTopSpeed, cleanActivity } from "../src/player/poseActivity.ts";
import { decodeActivity, decodePose, encodePose } from "../src/player/poseCodec.ts";

const state = (x: number, y = 0): PlayerState => ({
  position: { x, y, z: 0 },
  verticalSpeed: 0,
  mode: "ground",
  facing: 0,
  anim: "idle",
  rideAvailable: false,
  mounted: false,
  airJumps: 0,
  charge: 0,
});

/** `dt` seconds of straight movement at `speed`, both samples claiming `activity`. */
function run(speed: number, activity: number, dt = 1): ReturnType<typeof checkMovementPlausibility> {
  const from: PoseSample = { state: state(0), time: 0, activity };
  const to: PoseSample = { state: state(speed * dt), time: dt, activity };
  return checkMovementPlausibility(from, to);
}

describe("activity-aware plausibility", () => {
  it("passes each activity at its top speed", () => {
    expect(run(SLED.maxSpeed, ACTIVITY.sled).ok).toBe(true);
    expect(run(SKI.maxSpeed, ACTIVITY.skiDownhill).ok).toBe(true);
    expect(run(SKI.maxSpeed, ACTIVITY.skiCrossCountry).ok).toBe(true);
    expect(run(FLIGHT.maxSpeed, ACTIVITY.fly).ok).toBe(true);
    expect(run(FLIGHT.maxSpeed, ACTIVITY.fly, 1 / 12).ok).toBe(true);
  });

  it("rejects the same speeds without the activity (speed hack on foot)", () => {
    expect(run(PLAYER.sprintSpeed * 2, ACTIVITY.none).ok).toBe(false);
    // The sled's top speed is within the walking margin and the bike's, so it needs no code of its own.
    expect(run(SLED.maxSpeed * 2, ACTIVITY.sled).ok).toBe(false);
    expect(run(SKI.maxSpeed, ACTIVITY.none).ok).toBe(false);
    expect(run(FLIGHT.maxSpeed, ACTIVITY.none).ok).toBe(false);
    // A sled code does not buy ski speed, and an emote code buys nothing.
    expect(run(SKI.maxSpeed, ACTIVITY.sled).ok).toBe(false);
    expect(run(SKI.maxSpeed, ACTIVITY.wave).ok).toBe(false);
    expect(run(PLAYER.sprintSpeed, ACTIVITY.none).ok).toBe(true);
  });

  it("still rejects a teleport during a ski, a sled and a flight", () => {
    for (const activity of [ACTIVITY.skiDownhill, ACTIVITY.sled, ACTIVITY.fly]) {
      const from: PoseSample = { state: state(0), time: 0, activity };
      const to: PoseSample = { state: state(120), time: 0.5, activity };
      const result = checkMovementPlausibility(from, to);
      expect(result.ok).toBe(false);
      expect(result.reasons).toContain("horizontal-speed");
    }
  });

  it("lets a flight climb as fast as the craft and nobody else", () => {
    const climb = (activity: number) =>
      checkMovementPlausibility(
        { state: state(0, 0), time: 0, activity },
        { state: { ...state(0, 25), mode: "air" }, time: 1, activity },
      );
    expect(climb(ACTIVITY.fly).ok).toBe(true);
    expect(climb(ACTIVITY.none).ok).toBe(false);
  });

  it("has no top speed for emotes, tennis and snowball poses", () => {
    const quiet = [ACTIVITY.none, ACTIVITY.glider, ACTIVITY.tennis, ACTIVITY.wave, ACTIVITY.cheer, ACTIVITY.sit, ACTIVITY.angel, ACTIVITY.throwing, ACTIVITY.packing];
    for (const code of quiet) expect(activityTopSpeed(code)).toBe(0);
  });
});

describe("activity byte of the pose frame", () => {
  const bounds = campusBounds();

  it("round trips every known code and keeps the frame 16 bytes", () => {
    for (let code = 0; code <= ACTIVITY_MAX; code++) {
      const bytes = encodePose(state(10), bounds, code);
      expect(bytes.byteLength).toBe(16);
      expect(decodeActivity(bytes)).toBe(code);
      expect(decodePose(bytes, bounds)?.position.x).toBeCloseTo(10, 0);
    }
  });

  it("reads old frames and unknown values as none", () => {
    expect(decodeActivity(encodePose(state(0), bounds))).toBe(0);
    const bytes = encodePose(state(0), bounds, 4);
    bytes[12] = 200;
    expect(decodeActivity(bytes)).toBe(0);
    expect(decodeActivity(new Uint8Array(3))).toBe(0);
    expect(encodePose(state(0), bounds, 99)[12]).toBe(0);
    expect(encodePose(state(0), bounds, -1)[12]).toBe(0);
    expect(cleanActivity(1.5)).toBe(0);
    expect(cleanActivity(Number.NaN)).toBe(0);
  });
});
