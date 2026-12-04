import { describe, expect, it } from "vitest";
import { createDamageWatch, healthColor, healthTier, LOW_HEALTH } from "../src/snowfight/healthFx.ts";
import { fightStrings } from "../src/snowfight/strings.ts";

const channels = (css: string): number[] => (css.match(/\d+/g) ?? []).map(Number);

describe("health bar colour", () => {
  it("goes green, yellow, orange, red as health drops", () => {
    const [r1, g1] = channels(healthColor(1));
    const [r2, g2] = channels(healthColor(0.75));
    const [r3, g3] = channels(healthColor(0.6));
    const [r4, g4] = channels(healthColor(LOW_HEALTH));
    expect(g1!).toBeGreaterThan(r1!);
    expect(r2!).toBeGreaterThan(190);
    expect(g2!).toBeGreaterThan(180);
    expect(r3!).toBeGreaterThan(g3!);
    expect(g3!).toBeLessThan(g2!);
    expect(r4!).toBeGreaterThan(200);
    expect(g4!).toBeLessThan(70);
  });
  it("is unmistakably red at and below the low threshold", () => {
    expect(healthColor(0.35)).toBe(healthColor(0.1));
    expect(healthColor(0)).toBe(healthColor(0.35));
  });
  it("clamps out-of-range input", () => {
    expect(healthColor(2)).toBe(healthColor(1));
    expect(healthColor(-1)).toBe(healthColor(0));
  });
  it("tiers: ok above 60%, mid to 35%, low from 35% down", () => {
    expect(healthTier(1)).toBe("ok");
    expect(healthTier(0.61)).toBe("ok");
    expect(healthTier(0.6)).toBe("mid");
    expect(healthTier(0.36)).toBe("mid");
    expect(healthTier(0.35)).toBe("low");
    expect(healthTier(0)).toBe("low");
  });
});

describe("damage warning trigger", () => {
  it("reports the health lost, whatever the source", () => {
    const w = createDamageWatch();
    expect(w.update(100, true)).toBe(0);
    expect(w.update(100, true)).toBe(0);
    expect(w.update(88, true)).toBe(12);
    expect(w.update(88, true)).toBe(0);
    expect(w.update(60, true)).toBe(28);
    expect(w.update(0, true)).toBe(60);
  });
  it("does not fire on healing, respawn or when the fight starts or stops", () => {
    const w = createDamageWatch();
    expect(w.update(40, true)).toBe(0);
    expect(w.update(100, true)).toBe(0);
    expect(w.update(70, false)).toBe(0);
    expect(w.update(30, true)).toBe(0);
  });
});

describe("texts", () => {
  it("has English and French low-health and knock-out lines", () => {
    for (const key of ["lowHealth", "knockedOut"] as const) {
      expect(fightStrings[key].en.length).toBeGreaterThan(0);
      expect(fightStrings[key].fr.length).toBeGreaterThan(0);
    }
  });
});
