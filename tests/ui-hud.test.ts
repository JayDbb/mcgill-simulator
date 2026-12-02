/** UX-101.6: HUD time/weather preference persistence. */
import { afterEach, describe, expect, it } from "vitest";
import { HUD_PREFS_VERSION, loadHudPreferences, saveHudPreferences } from "../src/ui/hud.ts";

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

  it("defaults to the winter blue hour with light snowfall", () => {
    installStorage();
    expect(loadHudPreferences()).toEqual({ time: "dusk", weather: "snow", season: "winter" });
  });

  it("persists time and weather presets", () => {
    installStorage();
    const chosen = { time: "night", weather: "rain", season: "autumn" } as const;
    expect(saveHudPreferences(chosen)).toEqual(chosen);
    expect(loadHudPreferences()).toEqual(chosen);
  });

  it("starts winter, snow and dusk with the storage blocked", () => {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: () => { throw new Error("blocked"); },
    });
    expect(loadHudPreferences()).toEqual({ time: "dusk", weather: "snow", season: "winter" });
    expect(saveHudPreferences({ time: "day", weather: "clear", season: "summer" }).season).toBe("summer");
  });

  it("resets an old unversioned value to the defaults once, then respects new choices", () => {
    installStorage();
    localStorage.setItem("mcgill.hud.v1", JSON.stringify({ time: "day", weather: "rain", season: "autumn" }));
    expect(loadHudPreferences()).toEqual({ time: "dusk", weather: "snow", season: "winter" });
    expect(JSON.parse(memory.get("mcgill.hud.v1")!).v).toBe(HUD_PREFS_VERSION);
    saveHudPreferences({ time: "day", weather: "rain", season: "autumn" });
    expect(loadHudPreferences()).toEqual({ time: "day", weather: "rain", season: "autumn" });
  });

  it("leaves the other settings keys alone when it migrates", () => {
    installStorage();
    localStorage.setItem("mcgill.display.v1", "keep");
    localStorage.setItem("mcgill.hud.v1", JSON.stringify({ time: "day", weather: "clear", season: "summer" }));
    loadHudPreferences();
    expect(memory.get("mcgill.display.v1")).toBe("keep");
  });
});
