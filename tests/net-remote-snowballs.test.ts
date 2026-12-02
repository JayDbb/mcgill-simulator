/** Snowballs relayed from other players: harmless, visual only, and hidden by the same rules as their avatars. */
import { describe, expect, it } from "vitest";
import { RemoteSnowballs, shouldDrawThrow, type ThrowMessage } from "../src/activities/remoteSnowballs.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { box, flatWorld } from "./helpers.ts";

const message = (patch: Partial<ThrowMessage> = {}): ThrowMessage => ({ t: "throw", from: 3, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, p: 1, ...patch });
const open = { hidePlayers: false, serverThrow: true, senderKnown: true, senderMuted: false };

describe("which relayed throws are drawn", () => {
  it("draws only with the server flag on, players shown, and a known sender who is not muted", () => {
    expect(shouldDrawThrow(open)).toBe(true);
    expect(shouldDrawThrow({ ...open, serverThrow: false })).toBe(false);
    expect(shouldDrawThrow({ ...open, hidePlayers: true })).toBe(false);
    expect(shouldDrawThrow({ ...open, senderMuted: true })).toBe(false);
    expect(shouldDrawThrow({ ...open, senderKnown: false })).toBe(false);
  });
});

describe("RemoteSnowballs", () => {
  const world = flatWorld([box("wall", -1, -12, 1, -11)]);
  const collision = new FootprintCollision(world);

  it("flies a ball along the relayed aim and puffs it on a wall, with nobody hit", () => {
    const remote = new RemoteSnowballs();
    remote.spawn(message(), collision);
    expect(remote.balls).toHaveLength(1);
    expect(remote.balls[0]!.velocity.z).toBeLessThan(0);
    for (let i = 0; i < 120 && remote.balls.length > 0; i++) remote.step(collision, world.bounds, 1 / 60);
    expect(remote.balls).toHaveLength(0);
    expect(remote.puffs.length).toBeGreaterThan(0);
    expect(remote.puffs[0]!.position.z).toBeCloseTo(-11, 0);
  });

  it("ignores non-finite numbers and limits the balls in flight", () => {
    const remote = new RemoteSnowballs();
    remote.spawn(message({ yaw: Number.NaN }), collision);
    expect(remote.balls).toHaveLength(0);
    for (let i = 0; i < 20; i++) remote.spawn(message(), collision);
    expect(remote.balls.length).toBeLessThanOrEqual(6);
    remote.clear();
    expect(remote.balls).toHaveLength(0);
  });
});
