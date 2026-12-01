export type FrameCap = 30 | 60 | 0;

const STORAGE_KEY = "mcgill.display.v1";

export interface DisplaySettings {
  frameCap: FrameCap;
  showFps: boolean;
  reducedMotion: boolean;
}

const DEFAULTS: DisplaySettings = {
  frameCap: 60,
  showFps: false,
  reducedMotion: prefersReducedMotion(),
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

export function loadDisplaySettings(): DisplaySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<DisplaySettings>;
    return {
      frameCap: isFrameCap(parsed.frameCap) ? parsed.frameCap : DEFAULTS.frameCap,
      showFps: parsed.showFps === true,
      reducedMotion: parsed.reducedMotion === true || (parsed.reducedMotion !== false && prefersReducedMotion()),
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
