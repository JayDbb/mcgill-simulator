/**
 * FEAT-301.6: Online settings — show/hide other players (local preference).
 * Social stays off by default; this only affects rendering once presence is live.
 */
const STORAGE_KEY = "mcgill.online.v1";

export interface OnlineSettings {
  /** When true, remote avatars and labels are not drawn. */
  hidePlayers: boolean;
}

export const DEFAULT_ONLINE_SETTINGS: OnlineSettings = {
  hidePlayers: false,
};

export function loadOnlineSettings(): OnlineSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<OnlineSettings> | null;
    return { hidePlayers: raw?.hidePlayers === true };
  } catch {
    return { ...DEFAULT_ONLINE_SETTINGS };
  }
}

export function saveOnlineSettings(settings: OnlineSettings): OnlineSettings {
  const next: OnlineSettings = { hidePlayers: settings.hidePlayers === true };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Preference still applies for this page.
  }
  return next;
}
