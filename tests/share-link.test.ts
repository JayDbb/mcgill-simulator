import { describe, expect, it } from "vitest";
import { createPlayer, teleportPlayer } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { WorldCollision } from "../src/world/types.ts";
import { encodeShare, parseShare, MAX_SHARE_LENGTH } from "../src/ui/share/link.ts";
import { snapToWalkable } from "../src/ui/share/start.ts";
import { box, flatWorld } from "./helpers.ts";

describe("encodeShare", () => {
  it("rounds position to 1 m and writes only the six fields", () => {
    const code = encodeShare({ x: -12.4, z: 99.6, yaw: Math.PI / 2, time: "dusk", weather: "snow", season: "winter" });
    expect(code).toBe("1.-12.100.90.ksw");
  });
  it("wraps facing into 0-359 degrees", () => {
    expect(encodeShare({ x: 0, z: 0, yaw: -Math.PI / 2, time: "day", weather: "clear", season: "summer" })).toBe("1.0.0.270.dcm");
  });
  it("round-trips through parseShare", () => {
    const code = encodeShare({ x: 31, z: -7, yaw: 1, time: "night", weather: "rain", season: "autumn" });
    expect(parseShare(code)).toMatchObject({ x: 31, z: -7, time: "night", weather: "rain", season: "autumn" });
  });
  it("never writes a non-finite number", () => {
    expect(encodeShare({ x: NaN, z: Infinity, yaw: NaN, time: "day", weather: "clear", season: "summer" })).toBe("1.0.0.0.dcm");
  });
});

describe("parseShare", () => {
  it("parses a good code", () => {
    const s = parseShare("1.-12.100.90.ksw")!;
    expect(s.x).toBe(-12);
    expect(s.z).toBe(100);
    expect(s.yaw).toBeCloseTo(Math.PI / 2);
    expect([s.time, s.weather, s.season]).toEqual(["dusk", "snow", "winter"]);
  });
  it.each([
    null, undefined, "", "   ", "garbage", "<script>alert(1)</script>", "javascript:alert(1)", "1", "1.2", "2.1.1.1.dcw",
    "1.NaN.5.0.dcw", "1.Infinity.5.0.dcw", "1.1e9.5.0.dcw", "1.0x10.5.0.dcw", "1.1.2.3.4.5.6.7", "1..5.0.dcw", "1.1.1.1.dcw.extra",
    "1.99999999999999999999.5.0.dcw", "1.5.5.0.dcw\u0000", "1.-0x.5.0.dcw", "1.5.5.0.dcw" + "x".repeat(MAX_SHARE_LENGTH),
  ])("ignores %j", (raw) => {
    expect(parseShare(raw as string | null | undefined)).toBeNull();
  });
  it("clamps huge but well-formed numbers", () => {
    const s = parseShare("1.9999999.-9999999.0.dcw")!;
    expect(s.x).toBe(100000);
    expect(s.z).toBe(-100000);
  });
  it("normalizes facing modulo 360 and drops a bad facing", () => {
    expect(parseShare("1.0.0.450.dcw")!.yaw).toBeCloseTo(Math.PI / 2);
    expect(parseShare("1.0.0.zz.dcw")!.yaw).toBeUndefined();
    expect(Object.is(parseShare("1.-0.0.0.dcw")!.x, 0)).toBe(true);
  });
  it("drops each bad environment letter on its own", () => {
    const s = parseShare("1.3.4.5.xsq")!;
    expect(s.time).toBeUndefined();
    expect(s.weather).toBe("snow");
    expect(s.season).toBeUndefined();
    expect(parseShare("1.3.4.5.")!.time).toBeUndefined();
  });
  it("returns plain data only", () => {
    const s = parseShare("1.3.4.5.dcw")!;
    expect(Object.keys(s).sort()).toEqual(["season", "time", "weather", "x", "yaw", "z"]);
  });
});

describe("snapToWalkable", () => {
  const world = flatWorld([box("b", -30, -30, 30, 30)]);
  const collision = new FootprintCollision(world);
  const base = createPlayer(collision, 60, 60, 0);
  const walkable = (x: number, z: number): boolean => teleportPlayer(base, x, z, collision, world.bounds) !== base;

  it("keeps a free point as it is", () => {
    expect(snapToWalkable(collision, world.bounds, base, 60, 60)).toEqual({ x: 60, z: 60 });
  });
  it("moves a point inside a building to the nearest free point outside", () => {
    const p = snapToWalkable(collision, world.bounds, base, 25, 0)!;
    expect(p).not.toBeNull();
    expect(walkable(p.x, p.z)).toBe(true);
    expect(Math.hypot(p.x - 25, p.z)).toBeLessThan(12);
  });
  it("pulls a point outside the world back inside, even when it is non-finite", () => {
    const p = snapToWalkable(collision, world.bounds, base, 5000, 5000)!;
    expect(p.x).toBeLessThanOrEqual(world.bounds.maxX);
    expect(walkable(p.x, p.z)).toBe(true);
    expect(snapToWalkable(collision, world.bounds, base, NaN, 3)).toBeNull();
  });
  it("avoids water", () => {
    const wet: WorldCollision = Object.create(collision) as WorldCollision;
    wet.waterAt = (x) => (x > 50 ? { surfaceHeight: 0 } : null);
    const p = snapToWalkable(wet, world.bounds, base, 70, 60)!;
    expect(p.x).toBeLessThanOrEqual(50);
  });
  it("avoids ground too steep to walk", () => {
    const steep: WorldCollision = Object.create(collision) as WorldCollision;
    steep.steepUphill = (x) => (x > 50 ? { x: 1, z: 0 } : null);
    const p = snapToWalkable(steep, world.bounds, base, 70, 60)!;
    expect(p.x).toBeLessThanOrEqual(50);
  });
  it("gives up (null) when nothing walkable is near", () => {
    const none: WorldCollision = Object.create(collision) as WorldCollision;
    none.waterAt = () => ({ surfaceHeight: 0 });
    expect(snapToWalkable(none, world.bounds, base, 60, 60)).toBeNull();
  });
});
