/** FEAT-301.2: quantized binary poses. */
import { describe, expect, it } from "vitest";
import { createPlayer } from "../src/player/controller.ts";
import { decodePose, encodePose, POSE_BYTES } from "../src/player/poseCodec.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

describe("FEAT-301.2 pose codec", () => {
  it("round-trips position, facing and flags within quantization error", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const state = {
      ...createPlayer(collision, 12.5, -40.25, 1.1),
      verticalSpeed: 3.25,
      mode: "air" as const,
      anim: "jump" as const,
      mounted: false,
      rideAvailable: true,
    };
    const bytes = encodePose(state, world.bounds);
    expect(bytes.byteLength).toBe(POSE_BYTES);
    const back = decodePose(bytes, world.bounds)!;
    expect(back.position.x).toBeCloseTo(state.position.x, 1);
    expect(back.position.z).toBeCloseTo(state.position.z, 1);
    expect(back.position.y).toBeCloseTo(state.position.y, 1);
    expect(back.facing).toBeCloseTo(state.facing, 2);
    expect(back.mode).toBe("air");
    expect(back.anim).toBe("jump");
    expect(back.rideAvailable).toBe(true);
    expect(back.mounted).toBe(false);
    expect(back.verticalSpeed).toBeCloseTo(3.25, 1);
  });

  it("rejects undersized buffers", () => {
    expect(decodePose(new Uint8Array(4), flatWorld().bounds)).toBeNull();
  });
});
