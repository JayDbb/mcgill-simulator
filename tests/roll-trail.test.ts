/** FEAT-225: the clean strip a rolled snowball leaves in the snow. */
import { describe, expect, it } from "vitest";
import { ROLL_TRAIL, RollTrail } from "../src/winterfun/rollTrail.ts";

describe("rolled snowball trail", () => {
  it("leaves a strip while rolling, as wide as the ball, and stops when it is let go or teleported", () => {
    const trail = new RollTrail();
    for (let x = 0; x < 6; x += 0.1) trail.step({ x, z: 0, radius: 0.3 }, 1 / 60);
    expect(trail.segments.length).toBeGreaterThan(15);
    const count = trail.segments.length;
    trail.step(null, 1 / 60);
    trail.step({ x: 50, z: 0, radius: 0.3 }, 1 / 60);
    expect(trail.segments).toHaveLength(count);
    expect(trail.segments[0]!.width).toBeCloseTo(0.54, 2);
  });

  it("is bounded, fades away and can be cleared", () => {
    const trail = new RollTrail();
    for (let x = 0; x < 200; x += 0.1) trail.step({ x: x % 3.5, z: Math.floor(x / 3.5) * 0.01, radius: 0.2 }, 0.001);
    expect(trail.segments.length).toBeLessThanOrEqual(ROLL_TRAIL.count);
    trail.step(null, ROLL_TRAIL.life + 1);
    expect(trail.segments).toHaveLength(0);
    trail.step({ x: 0, z: 0, radius: 0.2 }, 0);
    trail.step({ x: 1, z: 0, radius: 0.2 }, 0);
    trail.clear();
    expect(trail.segments).toHaveLength(0);
  });
});
