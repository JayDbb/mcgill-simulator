/** Base radians per mouse pixel at multiplier 1 (Explore default). */
export const BASE_SENSITIVITY = 0.0025;
export const DEFAULT_MULTIPLIER = 1;
export const MIN_MULTIPLIER = 0.25;
export const MAX_MULTIPLIER = 3;

const STORAGE_KEY = "mcgill.sensitivity.v1";

export function clampMultiplier(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_MULTIPLIER;
  return Math.min(MAX_MULTIPLIER, Math.max(MIN_MULTIPLIER, value));
}

export function effectiveSensitivity(multiplier: number): number {
  return BASE_SENSITIVITY * clampMultiplier(multiplier);
}

export function loadSensitivityMultiplier(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return DEFAULT_MULTIPLIER;
    return clampMultiplier(Number(raw));
  } catch {
    return DEFAULT_MULTIPLIER;
  }
}

export function saveSensitivityMultiplier(value: number): number {
  const next = clampMultiplier(value);
  try {
    localStorage.setItem(STORAGE_KEY, String(next));
  } catch {
    // Gameplay can still use the in-memory value without storage.
  }
  return next;
}
