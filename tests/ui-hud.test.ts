/** UX-101.6: HUD time/weather preference persistence. */
import { afterEach, describe, expect, it } from "vitest";
import { loadHudPreferences, saveHudPreferences } from "../src/ui/hud.ts";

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

describe("UX-101.6 HUD preferences", () => {
  afterEach(() => {
    memory.clear();
  });

  it("defaults to the blue-hour dusk and clear weather", () => {
    installStorage();
    expect(loadHudPreferences()).toEqual({ time: "dusk", weather: "clear" });
  });

  it("persists time and weather presets", () => {
    installStorage();
    expect(saveHudPreferences({ time: "dusk", weather: "snow" })).toEqual({
      time: "dusk",
      weather: "snow",
    });
    expect(loadHudPreferences()).toEqual({ time: "dusk", weather: "snow" });
  });
});
