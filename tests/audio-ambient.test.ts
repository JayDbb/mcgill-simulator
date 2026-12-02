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

  describe("audio context creation (PERF-101.5)", () => {
    function fakeTarget() {
      const log = { made: 0, resumed: 0, gains: [] as number[] };
      const node = () => ({
        connect() {}, start() {}, stop() {}, buffer: null, loop: false, type: "", Q: { value: 0 },
        frequency: { value: 0 },
        gain: { value: 0, setTargetAtTime() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      });
      class FakeContext {
        sampleRate = 8000;
        currentTime = 0;
        destination = {};
        constructor() { log.made++; }
        createGain() { const g = node(); log.gains.push(0); return g; }
        createBufferSource = node;
        createBiquadFilter = node;
        createOscillator = node;
        createBuffer(_c: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
        resume() { log.resumed++; return Promise.resolve(); }
        close() { return Promise.resolve(); }
      }
      return { log, target: { AudioContext: FakeContext } as unknown as typeof globalThis };
    }
    const storage = (initial: string | null) => {
      Object.defineProperty(globalThis, "localStorage", {
        configurable: true,
        value: { getItem: () => initial, setItem: () => {}, removeItem: () => {} },
      });
    };

    it("makes no context while muted, and makes it when the sound is turned on", () => {
      storage(JSON.stringify({ muted: true, volume: 0.5 }));
      const { log, target } = fakeTarget();
      const audio = createAmbientAudio(target);
      audio.prepare();
      audio.unlock();
      expect(log.made).toBe(0);
      audio.setSettings({ muted: false, volume: 0.5 });
      expect(log.made).toBe(1);
      expect(log.resumed).toBe(1);
    });

    it("prepares the context on an early gesture without sounding, and resumes it at unlock", () => {
      storage(JSON.stringify({ muted: false, volume: 0.5 }));
      const { log, target } = fakeTarget();
      const audio = createAmbientAudio(target);
      audio.prepare();
      expect(log.made).toBe(1);
      expect(log.resumed).toBe(0);
      audio.unlock();
      audio.unlock();
      expect(log.made).toBe(1);
      expect(log.resumed).toBe(1);
    });

    it("still makes the context at unlock when nothing prepared it", () => {
      storage(JSON.stringify({ muted: false, volume: 0.5 }));
      const { log, target } = fakeTarget();
      const audio = createAmbientAudio(target);
      audio.unlock();
      expect(log.made).toBe(1);
      expect(log.resumed).toBe(1);
    });
  });
});
