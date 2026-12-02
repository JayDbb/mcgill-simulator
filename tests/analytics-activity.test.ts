import { describe, expect, it } from "vitest";
import { ActivityMonitor } from "../src/analytics/activity.ts";

describe("analytics activity", () => {
  it("counts active play only with recent input while visible and in play", () => {
    let now = 0;
    const monitor = new ActivityMonitor({ idleMs: 1_000, now: () => now });
    monitor.setInPlay(true, 0);
    monitor.noteInput(0);
    now = 500;
    expect(monitor.tick(now)).toBe("active");
    expect(monitor.isActivePlay(now)).toBe(true);
    expect(monitor.totals().activePlayMs).toBe(500);

    now = 2_000;
    expect(monitor.tick(now)).toBe("idle");
    expect(monitor.isActivePlay(now)).toBe(false);
    expect(monitor.totals().idleMs).toBe(1_500);
  });

  it("does not count a hidden tab as play", () => {
    let now = 0;
    const monitor = new ActivityMonitor({ idleMs: 60_000, now: () => now });
    monitor.setInPlay(true, 0);
    monitor.noteInput(0);
    now = 100;
    monitor.tick(now);
    monitor.setVisibility(false, now);
    now = 5_000;
    expect(monitor.tick(now)).toBe("hidden");
    expect(monitor.isActivePlay(now)).toBe(false);
    expect(monitor.totals().hiddenMs).toBe(4_900);
    expect(monitor.totals().activePlayMs).toBe(100);
  });
});
