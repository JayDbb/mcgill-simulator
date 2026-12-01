/** UX-101.3 / UX-101.4: title shots, blending, collision Play gate. */
import { describe, expect, it } from "vitest";
import { TITLE_SHOTS, collisionPlayReady, sampleTitleView } from "../src/ui/title.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";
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
