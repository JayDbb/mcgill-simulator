export type FrameCap = 30 | 60 | 0;
export type QualityPreset = "low" | "medium" | "high";

const STORAGE_KEY = "mcgill.display.v1";

export interface DisplaySettings {
  frameCap: FrameCap;
  showFps: boolean;
  reducedMotion: boolean;
  quality: QualityPreset;
}

const DEFAULTS: DisplaySettings = {
  frameCap: 60,
  showFps: false,
  reducedMotion: prefersReducedMotion(),
  quality: "medium",
};

function prefersReducedMotion(): boolean {
  try {
    return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function isFrameCap(value: unknown): value is FrameCap {
  return value === 0 || value === 30 || value === 60;
}

function isQuality(value: unknown): value is QualityPreset {
  return value === "low" || value === "medium" || value === "high";
}

export function loadDisplaySettings(): DisplaySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<DisplaySettings>;
    return {
      frameCap: isFrameCap(parsed.frameCap) ? parsed.frameCap : DEFAULTS.frameCap,
      showFps: parsed.showFps === true,
      reducedMotion: parsed.reducedMotion === true || (parsed.reducedMotion !== false && prefersReducedMotion()),
      quality: isQuality(parsed.quality) ? parsed.quality : DEFAULTS.quality,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveDisplaySettings(settings: DisplaySettings): DisplaySettings {
  const next: DisplaySettings = {
    frameCap: isFrameCap(settings.frameCap) ? settings.frameCap : DEFAULTS.frameCap,
    showFps: settings.showFps === true,
    reducedMotion: settings.reducedMotion === true,
    quality: isQuality(settings.quality) ? settings.quality : DEFAULTS.quality,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // In-memory settings still apply.
  }
  return next;
}

/** Minimum seconds between rendered frames for a cap (0 = uncapped). */
export function frameInterval(cap: FrameCap): number {
  return cap === 0 ? 0 : 1 / cap;
}

/** Post-processing runs on Medium and High (FEAT-106.3). */
export function qualityUsesPostProcess(quality: QualityPreset): boolean {
  return quality === "medium" || quality === "high";
}
