/** ART-112: procedural winter ambient bed and footsteps. Starts only after unlock(). */
import { AUDIO_PROVENANCE } from "./provenance.ts";
import { loadAudioSettings, saveAudioSettings, type AudioSettings } from "./settings.ts";

export type FootSurface = "snow" | "pavement" | "stairs";

/** Walking sounds snowy only while snow covers the ground: winter, or a dusting. */
export function footSurface(mode: string, anim: string, snowCover: number): FootSurface {
  if (mode === "climb") return "stairs";
  return anim === "run" || snowCover === 0 ? "pavement" : "snow";
}

export interface AmbientAudio {
  unlock(): void;
  setSettings(settings: AudioSettings): void;
  settings(): AudioSettings;
  /** Call from the player step when feet move on a surface. */
  footstep(surface: FootSurface): void;
  dispose(): void;
  provenance: typeof AUDIO_PROVENANCE;
}

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createAmbientAudio(target: typeof globalThis = globalThis): AmbientAudio {
  let settings = loadAudioSettings();
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let windGain: GainNode | null = null;
  let cityGain: GainNode | null = null;
  let unlocked = false;
  let lastStep = 0;

  const ensure = (): void => {
    if (ctx || typeof (target as { AudioContext?: unknown }).AudioContext === "undefined") return;
    const AC = (target as unknown as { AudioContext: typeof AudioContext }).AudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = settings.muted ? 0 : settings.volume;
    master.connect(ctx.destination);

    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer(ctx, 2);
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.value = 420;
    windGain = ctx.createGain();
    windGain.gain.value = 0.18;
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    wind.start();

    const city = ctx.createBufferSource();
    city.buffer = noiseBuffer(ctx, 3);
    city.loop = true;
    const cityFilter = ctx.createBiquadFilter();
    cityFilter.type = "lowpass";
    cityFilter.frequency.value = 180;
    cityGain = ctx.createGain();
    cityGain.gain.value = 0.08;
    city.connect(cityFilter);
    cityFilter.connect(cityGain);
    cityGain.connect(master);
    city.start();
  };

  const applyGain = (): void => {
    if (!master || !ctx) return;
    master.gain.setTargetAtTime(settings.muted ? 0 : settings.volume, ctx.currentTime, 0.05);
  };

  return {
    provenance: AUDIO_PROVENANCE,
    settings: () => ({ ...settings }),
    setSettings(next) {
      settings = saveAudioSettings(next);
      applyGain();
    },
    unlock() {
      if (unlocked) return;
      unlocked = true;
      ensure();
      void ctx?.resume();
      applyGain();
    },
    footstep(surface) {
      if (!unlocked || !ctx || !master || settings.muted || settings.volume <= 0) return;
      const now = ctx.currentTime;
      if (now - lastStep < 0.22) return;
      lastStep = now;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(ctx, 0.05);
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = surface === "stairs" ? 1400 : surface === "pavement" ? 900 : 380;
      filter.Q.value = surface === "snow" ? 0.7 : 1.4;
      const gain = ctx.createGain();
      gain.gain.value = surface === "snow" ? 0.12 : 0.18;
      gain.gain.exponentialRampToValueAtTime(0.001, now + (surface === "snow" ? 0.18 : 0.1));
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(now);
      src.stop(now + 0.2);
    },
    dispose() {
      void ctx?.close();
      ctx = null;
      master = null;
      windGain = null;
      cityGain = null;
      unlocked = false;
    },
  };
}
