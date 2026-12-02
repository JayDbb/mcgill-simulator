export type FrameCap = 30 | 60 | 0;
export type QualityLevel = "low" | "medium" | "high";
export type QualityPreset = QualityLevel | "auto";
/** ART-111.4 / UX-204: campus life is medium (or off); older auto/low/high values coerce to medium. */
export type LifeDensityPreset = "auto" | "off" | "low" | "medium" | "high";

const STORAGE_KEY = "mcgill.display.v1";

export interface DisplaySettings {
  frameCap: FrameCap;
  showFps: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  quality: QualityPreset;
  lifeDensity: LifeDensityPreset;
}

const DEFAULTS: DisplaySettings = {
  frameCap: 60,
  showFps: false,
  reducedMotion: prefersReducedMotion(),
  highContrast: prefersHighContrast(),
  quality: "auto",
  lifeDensity: "medium",
};

/** UX-204: only off and medium are kept; everything else becomes medium. */
export function normalizeLifeDensity(value: LifeDensityPreset): "off" | "medium" {
  return value === "off" ? "off" : "medium";
}

export interface DeviceHints {
  deviceMemory?: number;
  hardwareConcurrency?: number;
}

function prefersReducedMotion(): boolean {
  try {
    return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function prefersHighContrast(): boolean {
  try {
    return typeof matchMedia === "function" && (
      matchMedia("(prefers-contrast: more)").matches ||
      matchMedia("(forced-colors: active)").matches
    );
  } catch {
    return false;
  }
}

function isFrameCap(value: unknown): value is FrameCap {
  return value === 0 || value === 30 || value === 60;
}

function isQuality(value: unknown): value is QualityPreset {
  return value === "low" || value === "medium" || value === "high" || value === "auto";
}

function isLifeDensity(value: unknown): value is LifeDensityPreset {
  return value === "auto" || value === "off" || value === "low" || value === "medium" || value === "high";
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
      highContrast: parsed.highContrast === true || (parsed.highContrast !== false && prefersHighContrast()),
      quality: isQuality(parsed.quality) ? parsed.quality : DEFAULTS.quality,
      lifeDensity: normalizeLifeDensity(
        isLifeDensity(parsed.lifeDensity) ? parsed.lifeDensity : DEFAULTS.lifeDensity,
      ),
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
    highContrast: settings.highContrast === true,
    quality: isQuality(settings.quality) ? settings.quality : DEFAULTS.quality,
    lifeDensity: normalizeLifeDensity(
      isLifeDensity(settings.lifeDensity) ? settings.lifeDensity : DEFAULTS.lifeDensity,
    ),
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

/**
 * Auto picks Low when memory≤4 or cores≤4; High when both are generous; else Medium
 * (SPEC §9.3 / FEAT-106.4).
 */
export function resolveQuality(quality: QualityPreset, hints: DeviceHints = {}): QualityLevel {
  if (quality !== "auto") return quality;
  const memory = hints.deviceMemory ?? 8;
  const cores = hints.hardwareConcurrency ?? 8;
  if (memory <= 4 || cores <= 4) return "low";
  if (memory >= 8 && cores >= 8) return "high";
  return "medium";
}

/** Cap devicePixelRatio by quality (FEAT-106.4 pixel budgets). */
export function pixelRatioForQuality(quality: QualityLevel, deviceRatio: number): number {
  if (quality === "low") return Math.min(deviceRatio, 1);
  if (quality === "medium") return Math.min(deviceRatio, 1.5);
  return Math.min(deviceRatio, 2);
}

/** Rendered frames between shadow-map updates (1 = every frame). */
export function shadowCadenceForQuality(quality: QualityLevel): number {
  return PROFILES[quality].shadowCadence;
}

/**
 * What each quality level changes beyond the pixel ratio (PERF-501.3). High is the look the game
 * was made for; Medium and Low only take cost away.
 */
export interface QualityProfile {
  /** Whether the sun draws shadows at all. */
  shadows: boolean;
  /** Rendered frames between shadow-map updates. */
  shadowCadence: number;
  /** The most internal lines of the pixel look; fewer lines mean larger art pixels. */
  maxLines: number;
  /** Multisample count of the pixel look's target. */
  samples: number;
  /** Share of the fog's far plane that is drawn: the haze closes in with it, so nothing pops. */
  drawDistance: number;
  /** Metres beyond which paint, curbs and roof snow are left out. */
  detailDistance: number;
  /** Scale of the distances out to which props are drawn. */
  propReach: number;
  /** Share of the falling snow's flakes that are drawn. */
  snowShare: number;
}

const PROFILES: Record<QualityLevel, QualityProfile> = {
  high: { shadows: true, shadowCadence: 1, maxLines: 480, samples: 4, drawDistance: 1, detailDistance: 420, propReach: 1, snowShare: 1 },
  medium: { shadows: true, shadowCadence: 2, maxLines: 480, samples: 2, drawDistance: 0.85, detailDistance: 320, propReach: 0.8, snowShare: 0.7 },
  low: { shadows: false, shadowCadence: 4, maxLines: 270, samples: 2, drawDistance: 0.55, detailDistance: 180, propReach: 0.5, snowShare: 0.35 },
};

export function qualityProfile(quality: QualityLevel): QualityProfile {
  return PROFILES[quality];
}

/** Post-processing runs on Medium and High (FEAT-106.3). */
export function qualityUsesPostProcess(quality: QualityLevel): boolean {
  return quality === "medium" || quality === "high";
}

const CONTEXT_LOSS_KEY = "mcgill.contextLoss.v1";

/** Remember a WebGL context loss so the next boot forces Low (FEAT-106.5). */
export function markContextLoss(): void {
  try {
    localStorage.setItem(CONTEXT_LOSS_KEY, "1");
  } catch {
    // Ignore quota / private-mode failures.
  }
}

/** True once if a prior session lost the context; clears the marker. */
export function consumeContextLossFallback(): boolean {
  try {
    if (localStorage.getItem(CONTEXT_LOSS_KEY) === "1") {
      localStorage.removeItem(CONTEXT_LOSS_KEY);
      return true;
    }
  } catch {
    // Ignore.
  }
  return false;
}
