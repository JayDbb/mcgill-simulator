/** FEAT-202.4 physics: mount, call, hop flag, rideAvailable (prompt is Codex). */
import { describe, expect, it } from "vitest";
import { createBike } from "../src/player/bike.ts";
import { createPlayer } from "../src/player/controller.ts";
import { callBike, dismountBike, mountBike, RIDE_PROMPT_DISTANCE, withRideAvailability } from "../src/player/ride.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

describe("FEAT-202.4 ride helpers", () => {
  it("sets rideAvailable only when close and unmounted", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const player = createPlayer(collision, 0, 0);
    const bike = createBike(collision, 0, -RIDE_PROMPT_DISTANCE + 0.2, 0);
    expect(withRideAvailability(player, bike).rideAvailable).toBe(true);
    expect(withRideAvailability(player, createBike(collision, 0, -10, 0)).rideAvailable).toBe(false);
  });

  it("mounts in range, clears the prompt, and dismounts beside the bike", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const player = createPlayer(collision, 0, 0);
    const bike = createBike(collision, 0, -1, 0);
    const mounted = mountBike(player, bike);
    expect(mounted).not.toBeNull();
    expect(mounted!.player.mounted).toBe(true);
    expect(mounted!.player.rideAvailable).toBe(false);
    expect(mounted!.player.anim).toBe("bike");

    const off = dismountBike(mounted!.player, mounted!.bike, collision);
    expect(off).not.toBeNull();
    expect(off!.player.mounted).toBe(false);
    expect(off!.player.rideAvailable).toBe(true);
  });

  it("calls the bike behind the player when dry", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const player = createPlayer(collision, 5, 5, 0);
    const bike = createBike(collision, -20, -20, 1);
    const called = callBike(player, bike, collision);
    expect(Math.hypot(called.position.x - player.position.x, called.position.z - player.position.z)).toBeLessThan(3);
  });
});
