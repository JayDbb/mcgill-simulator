/** ART-112: ambient audio settings and provenance. */
import { describe, expect, it } from "vitest";
import { AUDIO_PROVENANCE } from "../src/audio/provenance.ts";
import { loadAudioSettings, saveAudioSettings } from "../src/audio/settings.ts";
import { createAmbientAudio } from "../src/audio/ambient.ts";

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

  it("exposes unlock/setSettings without throwing when AudioContext is missing", () => {
    const audio = createAmbientAudio({} as typeof globalThis);
    expect(() => audio.unlock()).not.toThrow();
    audio.setSettings({ muted: false, volume: 0.4 });
    expect(audio.settings().volume).toBeCloseTo(0.4);
    expect(() => audio.footstep("snow")).not.toThrow();
    audio.dispose();
  });
});
