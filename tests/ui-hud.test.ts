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

  it("keeps a choice saved before there were seasons, in winter", () => {
    installStorage();
    localStorage.setItem("mcgill.hud.v1", JSON.stringify({ time: "day", weather: "overcast" }));
    expect(loadHudPreferences()).toEqual({ time: "day", weather: "overcast", season: "winter" });
  });
});
