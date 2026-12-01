/** FEAT-301.3: movement plausibility checks. */
import { describe, expect, it } from "vitest";
import { createPlayer } from "../src/player/controller.ts";
import { checkMovementPlausibility } from "../src/player/plausibility.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

describe("FEAT-301.3 plausibility", () => {
  it("accepts normal sprint steps and rejects teleports", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const a = createPlayer(collision, 0, 0);
    const b = { ...a, position: { x: 0, y: 0, z: -0.12 } };
    expect(checkMovementPlausibility({ state: a, time: 0 }, { state: b, time: 1 / 60 }).ok).toBe(true);

    const far = { ...a, position: { x: 80, y: 0, z: 0 } };
    const bad = checkMovementPlausibility({ state: a, time: 0 }, { state: far, time: 0.2 });
    expect(bad.ok).toBe(false);
    expect(bad.reasons).toContain("horizontal-speed");
  });

  it("rejects impossible upward jumps and mount teleports", () => {
    const world = flatWorld();
    const collision = new FootprintCollision(world);
    const a = createPlayer(collision, 0, 0);
    const up = { ...a, position: { ...a.position, y: 20 }, mode: "air" as const };
    const rise = checkMovementPlausibility({ state: a, time: 0 }, { state: up, time: 0.1 });
    expect(rise.ok).toBe(false);
    expect(rise.reasons).toContain("vertical-ascent");

    const mounted = { ...a, mounted: true, position: { x: 30, y: 0, z: 0 } };
    const mount = checkMovementPlausibility({ state: a, time: 1 }, { state: mounted, time: 1.05 });
    expect(mount.ok).toBe(false);
    expect(mount.reasons).toContain("mount-teleport");
  });
});
