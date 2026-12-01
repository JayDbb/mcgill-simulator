/** ART-112: ambient audio settings and provenance. */
import { describe, expect, it } from "vitest";
import { AUDIO_PROVENANCE } from "../src/audio/provenance.ts";
import { loadAudioSettings, saveAudioSettings } from "../src/audio/settings.ts";
import { createAmbientAudio, footSurface } from "../src/audio/ambient.ts";
import { environmentFor } from "../src/render/environment.ts";

describe("ART-112 ambient audio", () => {
  it("lists provenance for every procedural clip", () => {
    expect(AUDIO_PROVENANCE.length).toBeGreaterThanOrEqual(5);
    for (const entry of AUDIO_PROVENANCE) {
      expect(entry.source).toBe("original-procedural");
      expect(entry.id.length).toBeGreaterThan(0);
      expect(entry.notes.length).toBeGreaterThan(0);
    }
  });

  it("persists mute and volume", () => {
    const memory = new Map<string, string>();
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, value: string) => { memory.set(key, value); },
        removeItem: (key: string) => { memory.delete(key); },
      },
    });
    expect(saveAudioSettings({ muted: true, volume: 0.2 })).toEqual({ muted: true, volume: 0.2 });
    expect(loadAudioSettings()).toEqual({ muted: true, volume: 0.2 });
  });

  it("sounds snowy underfoot only while snow covers the ground", () => {
    const walking = (season: "winter" | "summer" | "autumn", weather: "clear" | "rain" | "snow") =>
      footSurface("ground", "walk", environmentFor({ time: "day", weather, season }).snowCover);
    for (const season of ["summer", "autumn"] as const) {
      expect(walking(season, "clear")).toBe("pavement");
      expect(walking(season, "rain")).toBe("pavement");
      expect(walking(season, "snow")).toBe("snow");
    }
    expect(walking("winter", "clear")).toBe("snow");
    expect(footSurface("ground", "run", 1)).toBe("pavement");
    expect(footSurface("climb", "walk", 0)).toBe("stairs");
  });

  it("exposes unlock/setSettings without throwing when AudioContext is missing", () => {
    const audio = createAmbientAudio({} as typeof globalThis);
    expect(() => audio.unlock()).not.toThrow();
    audio.setSettings({ muted: false, volume: 0.4 });
    expect(audio.settings().volume).toBeCloseTo(0.4);
    expect(() => audio.footstep("snow")).not.toThrow();
    audio.dispose();
  });
});
