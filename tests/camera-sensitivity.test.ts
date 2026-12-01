/** FEAT-104.6: camera sensitivity setting and persistence. */
import { afterEach, describe, expect, it } from "vitest";
import { OrbitCamera } from "../src/camera/orbit.ts";
import {
  BASE_SENSITIVITY,
  DEFAULT_MULTIPLIER,
  MAX_MULTIPLIER,
  MIN_MULTIPLIER,
  clampMultiplier,
  effectiveSensitivity,
  loadSensitivityMultiplier,
  saveSensitivityMultiplier,
} from "../src/camera/sensitivity.ts";

const memory = new Map<string, string>();

function installStorage(): void {
  memory.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
      removeItem: (key: string) => { memory.delete(key); },
    },
  });
}

describe("FEAT-104.6 camera sensitivity", () => {
  afterEach(() => {
    memory.clear();
  });

  it("clamps multipliers and scales the base look rate", () => {
    expect(clampMultiplier(Number.NaN)).toBe(DEFAULT_MULTIPLIER);
    expect(clampMultiplier(0)).toBe(MIN_MULTIPLIER);
    expect(clampMultiplier(99)).toBe(MAX_MULTIPLIER);
    expect(effectiveSensitivity(1)).toBeCloseTo(BASE_SENSITIVITY);
    expect(effectiveSensitivity(2)).toBeCloseTo(BASE_SENSITIVITY * 2);
  });

  it("persists the multiplier across loads", () => {
    installStorage();
    expect(loadSensitivityMultiplier()).toBe(DEFAULT_MULTIPLIER);
    expect(saveSensitivityMultiplier(1.5)).toBe(1.5);
    expect(loadSensitivityMultiplier()).toBe(1.5);
    expect(saveSensitivityMultiplier(0.1)).toBe(MIN_MULTIPLIER);
    expect(loadSensitivityMultiplier()).toBe(MIN_MULTIPLIER);
  });

  it("scales orbit rotation with the effective sensitivity", () => {
    const slow = new OrbitCamera();
    const fast = new OrbitCamera();
    slow.rotate(100, 0, effectiveSensitivity(0.5));
    fast.rotate(100, 0, effectiveSensitivity(2));
    expect(fast.yaw).toBeCloseTo(slow.yaw * 4);
  });
});
