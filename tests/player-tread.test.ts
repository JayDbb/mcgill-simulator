/** FEAT-202.5: wheel and foot grass tread samples. */
import { describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createBike, stepBike } from "../src/player/bike.ts";
import { createPlayer, stepPlayer } from "../src/player/controller.ts";
import { mountBike } from "../src/player/ride.ts";
import { grassTreadSamples, grassTreadUniform } from "../src/player/tread.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

describe("FEAT-202.5 grass tread", () => {
  it("emits foot samples while walking and wheel samples while mounted", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    let player = createPlayer(collision, 0, 0);
    expect(grassTreadSamples(player, null)).toHaveLength(0);

    player = stepPlayer(
      player,
      { forward: 1, right: 0, sprint: false, jump: false, cameraYaw: 0 },
      collision,
      world.bounds,
      FIXED_DT,
    );
    const feet = grassTreadSamples(player, null);
    expect(feet).toHaveLength(1);
    expect(feet[0]!.strength).toBeGreaterThan(0);

    const mounted = mountBike(createPlayer(collision, 0, -1), createBike(collision, 0, -1, 0))!;
    let bike = mounted.bike;
    for (let i = 0; i < 45; i++) {
      bike = stepBike(bike, { drive: 1, steer: 0, hop: false }, collision, world.bounds, FIXED_DT);
    }
    const wheels = grassTreadSamples({ ...mounted.player, mounted: true }, bike);
    expect(wheels).toHaveLength(2);
    expect(wheels[0]!.strength).toBeGreaterThan(0);
    const packed = grassTreadUniform({ ...mounted.player, mounted: true }, bike);
    expect(packed).toHaveLength(12);
    expect(packed[2]).toBeGreaterThan(0);
  });
});
