/** ART-116: seeded trodden snow and drift piles. */
import { describe, expect, it } from "vitest";
import { DESIRE_LINE_WIDTH, snowStrokes } from "../src/render/layers/ground/tracks.ts";
import { POSES } from "../src/render/poses.ts";
import { loadRealWorld } from "./helpers.ts";

describe("snow strokes", () => {
  it("are the same on every load and there are some of each", async () => {
    const world = await loadRealWorld();
    const a = snowStrokes(world);
    expect(snowStrokes(world)).toEqual(a);
    expect(a.piles.length).toBeGreaterThan(0);
    expect(a.trodden.filter((s) => s.dash).length).toBeGreaterThan(3);
    expect(a.trodden.filter((s) => s.closed).length).toBeGreaterThan(20);
  });

  it("put a desire line across the lawn within sight of the vista pose", async () => {
    const world = await loadRealWorld();
    const lawns = snowStrokes(world).trodden.filter((s) => s.width === DESIRE_LINE_WIDTH);
    expect(lawns.length).toBeGreaterThan(0);
    const eye = POSES.vista!.eye;
    const near = lawns.some((s) => {
      for (let i = 0; i < s.points.length; i += 2) if (Math.hypot(s.points[i]! - eye.x, s.points[i + 1]! - eye.z) < 120) return true;
      return false;
    });
    expect(near).toBe(true);
  });
});
