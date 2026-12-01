/** UX-101.5: Roddick spawn and title transition easing. */
import { describe, expect, it } from "vitest";
import { toLocal } from "../src/core/coords.ts";
import { PLAY_SPAWN, TITLE_TRANSITION_SECONDS, easeInOutCubic } from "../src/ui/spawn.ts";

describe("UX-101.5 play spawn and transition", () => {
  it("places the player near Roddick Gates facing the Arts Building", () => {
    const roddick = toLocal({ lat: 45.50337, lon: -73.57468 });
    const arts = toLocal({ lat: 45.505233, lon: -73.577635 });
    expect(Math.hypot(PLAY_SPAWN.x - roddick.x, PLAY_SPAWN.z - roddick.z)).toBeLessThan(40);
    const expected = Math.atan2(arts.x - PLAY_SPAWN.x, -(arts.z - PLAY_SPAWN.z));
    expect(PLAY_SPAWN.facing).toBeCloseTo(expected, 5);
  });

  it("eases the title cut with a cubic curve", () => {
    expect(TITLE_TRANSITION_SECONDS).toBeGreaterThan(0.5);
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(0.25)).toBeLessThan(0.25);
  });
});
