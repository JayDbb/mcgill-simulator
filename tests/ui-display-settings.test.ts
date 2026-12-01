/** UX-101.8: frame cap and Show FPS persistence. */
import { afterEach, describe, expect, it } from "vitest";
import {
  consumeContextLossFallback,
  frameInterval,
  loadDisplaySettings,
  markContextLoss,
  saveDisplaySettings,
} from "../src/ui/displaySettings.ts";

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

describe("UX-101.8 display settings", () => {
  afterEach(() => {
    memory.clear();
  });

  it("defaults to 60 fps with Show FPS off and Auto quality", () => {
    installStorage();
    const loaded = loadDisplaySettings();
    expect(loaded.frameCap).toBe(60);
    expect(loaded.showFps).toBe(false);
    expect(loaded.quality).toBe("auto");
    expect(loaded.lifeDensity).toBe("auto");
    expect(typeof loaded.reducedMotion).toBe("boolean");
    expect(typeof loaded.highContrast).toBe("boolean");
    expect(frameInterval(60)).toBeCloseTo(1 / 60);
    expect(frameInterval(0)).toBe(0);
  });

  it("persists frame cap, Show FPS, reduced motion, high contrast, quality and life density", () => {
    installStorage();
    expect(saveDisplaySettings({
      frameCap: 30, showFps: true, reducedMotion: true, highContrast: true, quality: "high", lifeDensity: "low",
    })).toEqual({
      frameCap: 30,
      showFps: true,
      reducedMotion: true,
      highContrast: true,
      quality: "high",
      lifeDensity: "low",
    });
    expect(loadDisplaySettings()).toEqual({
      frameCap: 30,
      showFps: true,
      reducedMotion: true,
      highContrast: true,
      quality: "high",
      lifeDensity: "low",
    });
  });

  it("marks context loss and consumes a one-shot Low fallback (FEAT-106.5)", () => {
    installStorage();
    expect(consumeContextLossFallback()).toBe(false);
    markContextLoss();
    expect(consumeContextLossFallback()).toBe(true);
    expect(consumeContextLossFallback()).toBe(false);
  });
});
