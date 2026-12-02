/** A shared link applies for the visit only: it never overwrites the saved time, weather and season. */
import { beforeEach, describe, expect, it } from "vitest";
import { GameHud, loadHudPreferences, saveHudPreferences } from "../src/ui/hud.ts";

const memory = new Map<string, string>();

class FakeSelect {
  value = "";
  hidden = false;
  textContent = "";
  private readonly handlers: Array<() => void> = [];
  addEventListener(_type: string, handler: () => void): void { this.handlers.push(handler); }
  choose(value: string): void { this.value = value; for (const h of this.handlers) h(); }
}

function makeHud(): { hud: GameHud; selects: Record<string, FakeSelect> } {
  const selects: Record<string, FakeSelect> = {
    "#hud-time": new FakeSelect(), "#hud-weather": new FakeSelect(), "#hud-season": new FakeSelect(),
    "#hud-prompts": new FakeSelect(), "#hud-dash": new FakeSelect(),
    "#hud-clock": new FakeSelect(), "#hud-season-label": new FakeSelect(), "#hud-temp": new FakeSelect(),
  };
  const root = { querySelector: (selector: string) => selects[selector] ?? null } as unknown as HTMLElement;
  const doc = {
    documentElement: { dataset: {} as Record<string, string> },
    querySelector: (selector: string) => selects[selector] ?? null,
  };
  Object.defineProperty(globalThis, "document", { configurable: true, value: doc });
  return { hud: new GameHud(root), selects };
}

describe("shared link environment", () => {
  beforeEach(() => {
    memory.clear();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, value: string) => { memory.set(key, value); },
        removeItem: (key: string) => { memory.delete(key); },
      },
    });
  });

  it("shows the link's choices without saving them", () => {
    saveHudPreferences({ time: "day", weather: "clear", season: "summer" });
    const { hud, selects } = makeHud();
    let seen = "";
    hud.onPreferencesChange((p) => { seen = `${p.time}/${p.weather}/${p.season}`; });
    hud.applyForSession({ time: "night", weather: "snow", season: "winter" });
    expect(hud.preferences()).toEqual({ time: "night", weather: "snow", season: "winter" });
    expect(selects["#hud-time"]!.value).toBe("night");
    expect(seen).toBe("night/snow/winter");
    expect(loadHudPreferences()).toEqual({ time: "day", weather: "clear", season: "summer" });
  });

  it("saves only the setting the player then changes by hand", () => {
    saveHudPreferences({ time: "day", weather: "clear", season: "summer" });
    const { hud, selects } = makeHud();
    hud.applyForSession({ time: "night", weather: "snow", season: "winter" });
    selects["#hud-weather"]!.choose("rain");
    expect(hud.preferences()).toEqual({ time: "night", weather: "rain", season: "winter" });
    expect(loadHudPreferences()).toEqual({ time: "day", weather: "rain", season: "summer" });
  });

  it("returns to the saved preference when back at the main menu", () => {
    saveHudPreferences({ time: "day", weather: "clear", season: "summer" });
    const { hud, selects } = makeHud();
    hud.applyForSession({ time: "night", weather: "snow", season: "winter" });
    hud.restoreSaved();
    expect(hud.preferences()).toEqual({ time: "day", weather: "clear", season: "summer" });
    expect(selects["#hud-season"]!.value).toBe("summer");
    expect(loadHudPreferences()).toEqual({ time: "day", weather: "clear", season: "summer" });
  });

  it("Back to winter and Make it snow save in one go", () => {
    saveHudPreferences({ time: "night", weather: "rain", season: "autumn" });
    const { hud } = makeHud();
    hud.choose({ season: "winter", weather: "snow" });
    expect(loadHudPreferences()).toEqual({ time: "night", weather: "snow", season: "winter" });
    hud.choose({ time: "dusk", weather: "snow", season: "winter" });
    expect(hud.preferences()).toEqual({ time: "dusk", weather: "snow", season: "winter" });
  });
});
