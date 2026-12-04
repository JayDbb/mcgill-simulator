/**
 * FEAT-401.1: Fun Mode master switch + per-ability registry (SPEC §5.4).
 *
 * Fun Mode is withdrawn from the product for now: there is no Settings UI and nothing can switch it on. Whatever an
 * older build saved under STORAGE_KEY is ignored (and removed on the next load), so the abilities stay off for everyone.
 * The ability code stays compiled; set FUN_MODE_AVAILABLE to true (and restore the Settings controls) to bring it back.
 */
import type { PlayerAbilities } from "../player/controller.ts";
import type { Action } from "../player/input.ts";

const STORAGE_KEY = "mcgill.fun.v1";

/** Fun Mode is withdrawn for now: loading and saving always yield "off". */
export const FUN_MODE_AVAILABLE = false;

export const FUN_ABILITY_IDS = [
  "webSwing",
  "wallRun",
  "doubleJump",
  "glider",
  "ledgeGrab",
  "chargeJump",
  "roll",
] as const;

export type FunAbilityId = (typeof FUN_ABILITY_IDS)[number];

/** The quick-menu feature id of an ability: the registry only takes lowercase kebab ids (webSwing -> fun-web-swing). */
export function funFeatureId(id: FunAbilityId): string {
  return `fun-${id.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
}

export interface FunSettings {
  /** Master switch; when false every ability is off regardless of toggles. */
  enabled: boolean;
  abilities: Record<FunAbilityId, boolean>;
}

const DEFAULT_ABILITIES: Record<FunAbilityId, boolean> = {
  webSwing: true,
  wallRun: true,
  doubleJump: true,
  glider: true,
  ledgeGrab: true,
  chargeJump: true,
  roll: true,
};

export const DEFAULT_FUN_SETTINGS: FunSettings = {
  enabled: false,
  abilities: { ...DEFAULT_ABILITIES },
};

function sanitizeAbilities(raw: Partial<Record<FunAbilityId, unknown>> | undefined): Record<FunAbilityId, boolean> {
  const out = { ...DEFAULT_ABILITIES };
  if (!raw || typeof raw !== "object") return out;
  for (const id of FUN_ABILITY_IDS) {
    if (typeof raw[id] === "boolean") out[id] = raw[id]!;
  }
  return out;
}

/** Always "off" while Fun Mode is withdrawn; a stale saved master switch or toggles are dropped, not honoured. */
export function loadFunSettings(): FunSettings {
  if (!FUN_MODE_AVAILABLE) {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage unavailable: nothing was read anyway.
    }
    return { enabled: false, abilities: { ...DEFAULT_ABILITIES } };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { enabled: false, abilities: { ...DEFAULT_ABILITIES } };
    const parsed = JSON.parse(raw) as Partial<FunSettings>;
    return {
      enabled: parsed.enabled === true,
      abilities: sanitizeAbilities(parsed.abilities),
    };
  } catch {
    return { enabled: false, abilities: { ...DEFAULT_ABILITIES } };
  }
}

export function saveFunSettings(settings: FunSettings): FunSettings {
  const next: FunSettings = {
    enabled: FUN_MODE_AVAILABLE && settings.enabled === true,
    abilities: sanitizeAbilities(settings.abilities),
  };
  if (!FUN_MODE_AVAILABLE) return next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Session still uses in-memory settings.
  }
  return next;
}

/** Map enabled registry state to the physics ability bag. */
export function toPlayerAbilities(settings: FunSettings): PlayerAbilities {
  if (!settings.enabled) return {};
  const a = settings.abilities;
  return {
    webSwing: a.webSwing,
    wallRun: a.wallRun,
    doubleJump: a.doubleJump,
    glider: a.glider,
    ledgeGrab: a.ledgeGrab,
    chargeJump: a.chargeJump,
    roll: a.roll,
  };
}

/**
 * Does the Fun Mode ability on a shared default key apply right now? (precedence for Input.suppress: X is the glider
 * in the air, C is the charge jump on the ground and the ledge release on a hang; Fly and the snowball yield then.)
 */
export function funWinnerApplies(winner: Action, mode: string, settings: FunSettings): boolean {
  const a = toPlayerAbilities(settings);
  if (winner === "glider") return Boolean(a.glider) && mode === "air";
  if (winner === "releaseLedge") return Boolean(a.ledgeGrab) && mode === "hang";
  if (winner === "chargeJump") return Boolean(a.chargeJump) && (mode === "ground" || mode === "climb");
  return false;
}

/**
 * The live Fun Mode state, read from storage once and then kept in memory: the physics loop asks for the cached
 * abilities every step and must never parse localStorage. Anything that changes the settings goes through
 * setFunSettings; another tab's change arrives through watchFunStorage.
 */
let cached: FunSettings | null = null;
let cachedAbilities: PlayerAbilities = {};
const listeners = new Set<(settings: FunSettings) => void>();

function adopt(settings: FunSettings): FunSettings {
  cached = settings;
  cachedAbilities = toPlayerAbilities(settings);
  for (const listener of listeners) listener(settings);
  return settings;
}

export function currentFunSettings(): FunSettings {
  return cached ?? adopt(loadFunSettings());
}

/** The PlayerAbilities for stepPlayer: the same object until the settings change. */
export function currentFunAbilities(): PlayerAbilities {
  currentFunSettings();
  return cachedAbilities;
}

/** Save and publish new settings (settings sheet toggles). */
export function setFunSettings(settings: FunSettings): FunSettings {
  return adopt(saveFunSettings(settings));
}

/** Re-read storage (settings closed, or the key changed in another tab). */
export function refreshFunSettings(): FunSettings {
  return adopt(loadFunSettings());
}

/** Called now and after every change. Returns the unsubscribe. */
export function onFunSettingsChange(listener: (settings: FunSettings) => void): () => void {
  listeners.add(listener);
  listener(currentFunSettings());
  return () => { listeners.delete(listener); };
}

/** Refresh when another tab writes the Fun Mode key. */
export function watchFunStorage(target: Pick<Window, "addEventListener"> = window): void {
  target.addEventListener("storage", (event) => {
    const key = (event as StorageEvent).key;
    if (key === null || key === STORAGE_KEY) refreshFunSettings();
  });
}
