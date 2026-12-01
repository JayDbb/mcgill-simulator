/** ART-112.3: persisted mute and volume for ambient audio. */
const STORAGE_KEY = "mcgill.audio.v1";

export interface AudioSettings {
  muted: boolean;
  /** 0..1 master volume. */
  volume: number;
}

const DEFAULTS: AudioSettings = { muted: false, volume: 0.55 };

function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULTS.volume;
  return Math.max(0, Math.min(1, value));
}

export function loadAudioSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      muted: parsed.muted === true,
      volume: typeof parsed.volume === "number" ? clampVolume(parsed.volume) : DEFAULTS.volume,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveAudioSettings(settings: AudioSettings): AudioSettings {
  const next: AudioSettings = {
    muted: settings.muted === true,
    volume: clampVolume(settings.volume),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Session settings still apply.
  }
  return next;
}
