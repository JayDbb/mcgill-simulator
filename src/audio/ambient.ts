/** ART-112: procedural winter ambient bed and footsteps. Starts only after unlock(). */
import { AUDIO_PROVENANCE } from "./provenance.ts";
import { loadAudioSettings, saveAudioSettings, type AudioSettings } from "./settings.ts";

/** Shortest gap between two footstep sounds: below the step interval of the sprint (half a stride at sprint speed), so every step sounds. */
export const FOOTSTEP_MIN_INTERVAL = 0.18;

export type FootSurface = "snow" | "pavement" | "stairs";

/** Walking sounds snowy only while snow covers the ground: winter, or a dusting. */
export function footSurface(mode: string, anim: string, snowCover: number): FootSurface {
  if (mode === "climb") return "stairs";
  return anim === "run" || snowCover === 0 ? "pavement" : "snow";
}

/** What the bicycle is doing, for its sounds. */
export interface RideSound {
  /** Metres per second. */
  speed: number;
  /** Rolling without pedalling, when the freewheel ticks. */
  coasting: boolean;
  braking: boolean;
  snow: boolean;
}

/** How loud the tyres are, where their noise sits in Hz, and freewheel ticks per second. */
export function rideVoice(ride: RideSound | null): { gain: number; frequency: number; ticks: number } {
  const speed = ride ? Math.abs(ride.speed) : 0;
  if (!ride || speed < 0.3) return { gain: 0, frequency: 300, ticks: 0 };
  const share = Math.min(1, speed / 11);
  return {
    gain: (0.03 + 0.15 * share) * (ride.braking ? 1.6 : 1),
    // Snow crunches high and soft; tyres on bare ground hum low.
    frequency: (ride.snow ? 900 : 240) + speed * (ride.snow ? 110 : 45) + (ride.braking ? 700 : 0),
    ticks: ride.coasting ? Math.min(18, speed * 2.6) : 0,
  };
}

/** What the air sounds like in flight (FEAT-223): metres per second of speed, or null on foot, paused or muted. */
export interface FlySound { speed: number }

/** How loud the rushing wind is and where its noise sits in Hz: silent at a standstill, loud and bright at top speed. */
export function flyVoice(sound: FlySound | null): { gain: number; frequency: number } {
  if (!sound || sound.speed < 2) return { gain: 0, frequency: 300 };
  const share = Math.min(1, sound.speed / 40);
  return { gain: 0.02 + 0.2 * share ** 1.5, frequency: 350 + share * 1500 };
}

/** A one-shot sound: a pitched tone or a burst of filtered noise (tennis uses it, FEAT-221). */
export interface Voice {
  kind: "tone" | "noise";
  /** Pitch of a tone, or the centre of the noise band, in Hz. */
  frequency: number;
  /** For a tone: where the pitch ends up, in Hz. */
  sweepTo?: number;
  seconds: number;
  gain: number;
}

export interface AmbientAudio {
  /**
   * Makes the audio context now, silent, if sound is on. Call from the first user gesture on the
   * page (the first context of a browser starts the audio service, 60-100 ms), so that the Play
   * click has less to do. Does nothing while muted. unlock() still works without it.
   */
  prepare(): void;
  unlock(): void;
  setSettings(settings: AudioSettings): void;
  settings(): AudioSettings;
  /** Call from the player step when feet move on a surface. */
  footstep(surface: FootSurface): void;
  /** Rings the bicycle bell. False when muted, not yet unlocked or still ringing. */
  bell(): boolean;
  /** Plays a one-shot sound. False when muted or not yet unlocked. */
  play(voice: Voice): boolean;
  /** Call every frame with what the bike is doing, or null off the bike or while paused. */
  ride(sound: RideSound | null): void;
  /** Call every frame while flying with the speed, or null: the wind's rush rises with speed. Respects mute. */
  fly(sound: FlySound | null): void;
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
  let lastBell = -Infinity;
  let lastTick = 0;
  let rolling: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  let rushing: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  const audible = (): boolean => unlocked && !settings.muted && settings.volume > 0;

  const ensure = (): void => {
    // A muted game makes no context; turning the sound on is a gesture that makes it.
    if (ctx || settings.muted || settings.volume <= 0 || typeof (target as { AudioContext?: unknown }).AudioContext === "undefined") return;
    const AC = (target as unknown as { AudioContext: typeof AudioContext }).AudioContext;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = unlocked ? settings.volume : 0;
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
    master.gain.setTargetAtTime(unlocked && !settings.muted ? settings.volume : 0, ctx.currentTime, 0.05);
  };

  return {
    provenance: AUDIO_PROVENANCE,
    settings: () => ({ ...settings }),
    setSettings(next) {
      settings = saveAudioSettings(next);
      if (unlocked && !ctx) {
        ensure();
        void (ctx as AudioContext | null)?.resume();
      }
      applyGain();
    },
    prepare() {
      ensure();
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
      if (now - lastStep < FOOTSTEP_MIN_INTERVAL) return;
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
    bell() {
      if (!audible() || !ctx || !master || ctx.currentTime - lastBell < 0.35) return false;
      const now = (lastBell = ctx.currentTime);
      // Two strikes, each a pair of slightly clashing partials that ring out.
      for (const strike of [0, 0.13]) {
        for (const [frequency, level] of [[2093, 0.16], [2637, 0.1]] as const) {
          const tone = ctx.createOscillator();
          tone.frequency.value = frequency;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(level, now + strike);
          gain.gain.exponentialRampToValueAtTime(0.001, now + strike + 0.55);
          tone.connect(gain);
          gain.connect(master);
          tone.start(now + strike);
          tone.stop(now + strike + 0.6);
        }
      }
      return true;
    },
    play(voice) {
      if (!audible() || !ctx || !master) return false;
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(voice.gain, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + voice.seconds);
      gain.connect(master);
      if (voice.kind === "tone") {
        const tone = ctx.createOscillator();
        tone.type = "triangle";
        tone.frequency.setValueAtTime(voice.frequency, now);
        tone.frequency.exponentialRampToValueAtTime(Math.max(20, voice.sweepTo ?? voice.frequency), now + voice.seconds);
        tone.connect(gain);
        tone.start(now);
        tone.stop(now + voice.seconds + 0.02);
      } else {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer(ctx, voice.seconds);
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.value = voice.frequency;
        filter.Q.value = 0.9;
        src.connect(filter);
        filter.connect(gain);
        src.start(now);
        src.stop(now + voice.seconds + 0.02);
      }
      return true;
    },
    ride(sound) {
      if (!unlocked || !ctx || !master) return;
      const voice = rideVoice(audible() ? sound : null);
      if (!rolling) {
        if (voice.gain === 0) return;
        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer(ctx, 2);
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 0.8;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        source.start();
        rolling = { gain, filter };
      }
      const now = ctx.currentTime;
      rolling.gain.gain.setTargetAtTime(voice.gain, now, 0.08);
      rolling.filter.frequency.setTargetAtTime(voice.frequency, now, 0.08);
      if (voice.ticks === 0 || now - lastTick < 1 / voice.ticks) return;
      lastTick = now;
      const click = ctx.createOscillator();
      click.type = "square";
      click.frequency.value = 3200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
      click.connect(gain);
      gain.connect(master);
      click.start(now);
      click.stop(now + 0.02);
    },
    fly(sound) {
      if (!unlocked || !ctx || !master) return;
      const voice = flyVoice(audible() ? sound : null);
      if (!rushing) {
        if (voice.gain === 0) return;
        const source = ctx.createBufferSource();
        source.buffer = noiseBuffer(ctx, 2);
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 0.5;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        source.start();
        rushing = { gain, filter };
      }
      const now = ctx.currentTime;
      rushing.gain.gain.setTargetAtTime(voice.gain, now, 0.15);
      rushing.filter.frequency.setTargetAtTime(voice.frequency, now, 0.15);
    },
    dispose() {
      void ctx?.close();
      ctx = null;
      master = null;
      windGain = null;
      cityGain = null;
      rolling = null;
      rushing = null;
      lastBell = -Infinity;
      lastTick = 0;
      unlocked = false;
    },
  };
}
