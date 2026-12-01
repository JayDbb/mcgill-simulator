/** UX-101.3 / UX-101.4 / UX-101.9: title shots, blending, collision Play gate, clear eye. */
import { describe, expect, it } from "vitest";
import {
  TITLE_SHOTS,
  clearTitleEye,
  collisionPlayReady,
  pointUnderSolid,
  sampleTitleView,
  titleShotsForWorld,
} from "../src/ui/title.ts";
import { POSES } from "../src/render/poses.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld, loadRealWorld } from "./helpers.ts";
import type { WorldCollision } from "../src/world/types.ts";

describe("UX-101.3 title scene", () => {
  it("defines McGill landmark camera shots", () => {
    expect(TITLE_SHOTS.length).toBeGreaterThanOrEqual(3);
    expect(TITLE_SHOTS.map((shot) => shot.caption)).toEqual(
      expect.arrayContaining(["captionLowerField", "captionArts", "captionRedpath", "captionRoddick"]),
    );
    for (const shot of TITLE_SHOTS) {
      expect(shot.dwellSeconds).toBeGreaterThan(0);
      expect(Number.isFinite(shot.eye.x + shot.target.y)).toBe(true);
    }
  });

  it("holds the first shot, then blends and advances", () => {
    const held = sampleTitleView(TITLE_SHOTS, 0, 1);
    expect(held.eye).toEqual(TITLE_SHOTS[0]!.eye);
    expect(held.nextIndex).toBe(0);

    const blending = sampleTitleView(TITLE_SHOTS, 0, TITLE_SHOTS[0]!.dwellSeconds - 0.4);
    expect(blending.eye.x).not.toBeCloseTo(TITLE_SHOTS[0]!.eye.x, 5);
    expect(blending.nextIndex).toBe(0);

    const advanced = sampleTitleView(TITLE_SHOTS, 0, TITLE_SHOTS[0]!.dwellSeconds);
    expect(advanced.nextIndex).toBe(1);
    expect(advanced.captionChanged).toBe(true);
    expect(advanced.eye).toEqual(TITLE_SHOTS[1]!.eye);
  });
});

describe("UX-101.9 title camera clearance", () => {
  it("lifts an eye that starts under a solid above the roof", () => {
    const world = flatWorld();
    world.buildings.push({
      id: "way/wall",
      name: "Wall",
      height: 40,
      heightSource: "default",
      solid: true,
      rings: [new Float32Array([20, 40, 40, 40, 40, 90, 20, 90])],
    });
    const collision = new FootprintCollision(world);
    const target = { x: 0, y: 8, z: 0 };
    const wanted = { x: 30, y: 5, z: 65 };
    const cleared = clearTitleEye(collision, target, wanted);
    expect(pointUnderSolid(collision, cleared.x, cleared.y, cleared.z)).toBe(false);
    expect(cleared.x).toBeCloseTo(30, 5);
    expect(cleared.z).toBeCloseTo(65, 5);
    expect(cleared.y).toBeGreaterThan(40);
  });

  it("leaves an already-outdoor eye in place", () => {
    const collision = new FootprintCollision(flatWorld());
    const eye = { x: 25, y: 22, z: 70 };
    const cleared = clearTitleEye(collision, { x: 0, y: 8, z: 0 }, eye);
    expect(cleared).toEqual(eye);
  });

  it("keeps cleared eyes outside solids across a full title cycle on the real pack", async () => {
    const world = await loadRealWorld();
    const collision = new FootprintCollision(world);
    const shots = titleShotsForWorld(collision);
    const vista = POSES.vista!;
    const opening = sampleTitleView(shots, 0, 0, collision);
    for (const point of ["eye", "target"] as const) {
      const { x, z, height } = vista[point];
      expect(opening[point]).toEqual({ x, y: collision.terrainHeight(x, z) + height, z });
    }
    for (const shot of TITLE_SHOTS) {
      expect(pointUnderSolid(collision, shot.target.x, shot.target.y, shot.target.z)).toBe(false);
      expect(pointUnderSolid(collision, shot.eye.x, shot.eye.y, shot.eye.z)).toBe(false);
    }
    const dt = 1 / 60;
    const cycleSeconds = shots.reduce((sum, shot) => sum + shot.dwellSeconds, 0);
    let inside = 0;
    let frames = 0;
    let maxPull = 0;
    let index = 0;
    let shotElapsed = 0;
    const total = Math.ceil(cycleSeconds * 60) + 30;
    for (let i = 0; i < total; i++) {
      const unc = sampleTitleView(shots, index, shotElapsed + dt);
      const step = sampleTitleView(shots, index, shotElapsed + dt, collision);
      index = step.nextIndex;
      shotElapsed = step.nextElapsed;
      if (pointUnderSolid(collision, step.eye.x, step.eye.y, step.eye.z)) inside += 1;
      maxPull = Math.max(
        maxPull,
        Math.hypot(step.eye.x - unc.eye.x, step.eye.y - unc.eye.y, step.eye.z - unc.eye.z),
      );
      frames += 1;
    }
    expect(frames).toBeGreaterThan(100);
    expect(inside / frames).toBeLessThan(0.02);
    // Clearance may lift over roofs during blends, but must not yank shots back to Lower Field.
    expect(maxPull).toBeLessThan(40);
  }, 60_000);
});

describe("UX-101.4 Play collision gate", () => {
  it("accepts FootprintCollision at the Lower Field spawn", () => {
    const collision = new FootprintCollision(flatWorld());
    expect(collisionPlayReady(collision, 0, 0)).toBe(true);
  });

  it("rejects collision that throws or returns non-finite heights", () => {
    const broken: WorldCollision = {
      terrainHeight: () => Number.NaN,
      surfaceHeight: () => 0,
      ceiling: () => null,
      sweepCapsule: () => [],
      raycast: () => null,
      waterAt: () => null,
    };
    expect(collisionPlayReady(broken, 0, 0)).toBe(false);
    const throws: WorldCollision = {
      ...broken,
      terrainHeight: () => {
        throw new Error("missing");
      },
      surfaceHeight: () => 0,
    };
    expect(collisionPlayReady(throws, 0, 0)).toBe(false);
  });
});
