import { tidyHint } from "./touchHints.ts";
const STORAGE_KEY = "mcgill.hud.v1";

export type TimePreset = "day" | "dusk" | "night";
export type WeatherPreset = "clear" | "overcast" | "rain" | "snow";
export type Season = "winter" | "autumn" | "summer";

export interface HudPreferences {
  time: TimePreset;
  weather: WeatherPreset;
  season: Season;
}

// "snow" is the winter look the game has always opened with: light snowfall at dusk.
export const DEFAULT_HUD_PREFERENCES: Readonly<HudPreferences> = { time: "dusk", weather: "snow", season: "winter" };
const DEFAULTS = DEFAULT_HUD_PREFERENCES;

/**
 * Version of the saved object. Raise it on purpose to send every returning player back to the defaults above for
 * time, weather and season, once (see docs/features.md). Other settings live under their own keys and are not touched.
 */
export const HUD_PREFS_VERSION = 2;

const TIME_CLOCK: Record<TimePreset, string> = {
  day: "14:00",
  dusk: "17:30",
  night: "22:00",
};

const TEMP_C: Record<Season, Record<WeatherPreset, string>> = {
  winter: { clear: "−8°", overcast: "−4°", rain: "1°", snow: "−6°" },
  autumn: { clear: "12°", overcast: "9°", rain: "7°", snow: "1°" },
  summer: { clear: "24°", overcast: "21°", rain: "18°", snow: "16°" },
};

function isTime(value: unknown): value is TimePreset {
  return value === "day" || value === "dusk" || value === "night";
}

function isWeather(value: unknown): value is WeatherPreset {
  return value === "clear" || value === "overcast" || value === "rain" || value === "snow";
}

function isSeason(value: unknown): value is Season {
  return value === "winter" || value === "autumn" || value === "summer";
}

export function loadHudPreferences(): HudPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<HudPreferences> & { v?: unknown };
    if (parsed.v !== HUD_PREFS_VERSION) {
      // An older or unversioned value: start from the defaults once, and stamp the new version.
      const fresh = { ...DEFAULTS };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: HUD_PREFS_VERSION, ...fresh }));
      } catch {
        // Blocked storage: the defaults still apply to this visit.
      }
      return fresh;
    }
    return {
      time: isTime(parsed.time) ? parsed.time : DEFAULTS.time,
      weather: isWeather(parsed.weather) ? parsed.weather : DEFAULTS.weather,
      season: isSeason(parsed.season) ? parsed.season : DEFAULTS.season,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveHudPreferences(prefs: HudPreferences): HudPreferences {
  const next: HudPreferences = {
    time: isTime(prefs.time) ? prefs.time : DEFAULTS.time,
    weather: isWeather(prefs.weather) ? prefs.weather : DEFAULTS.weather,
    season: isSeason(prefs.season) ? prefs.season : DEFAULTS.season,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: HUD_PREFS_VERSION, ...next }));
  } catch {
    // Session still keeps the selection.
  }
  return next;
}

/** Gameplay HUD strip: time readout, prompts; environment selects live in Settings (ART-119.3). */
export class GameHud {
  private readonly timeSelect: HTMLSelectElement;
  private readonly weatherSelect: HTMLSelectElement;
  private readonly seasonSelect: HTMLSelectElement;
  private readonly prompts: HTMLElement;
  private readonly dash: HTMLElement | null;
  private readonly clock: HTMLElement | null;
  private readonly seasonLabel: HTMLElement | null;
  private readonly temp: HTMLElement | null;
  private prefs: HudPreferences;
  /** What is saved for next time. A shared link changes `prefs` for the session but never this. */
  private saved: HudPreferences;
  private onChange: ((prefs: HudPreferences) => void) | null = null;
  private seasonName: (season: Season) => string = (s) => s;

  constructor(root: HTMLElement) {
    // Selects moved into Settings, outside the HUD root: look in the root first, then the whole page.
    const find = (selector: string): Element | null =>
      root.querySelector(selector) ?? (typeof document === "undefined" ? null : document.querySelector(selector));
    this.timeSelect = find("#hud-time") as HTMLSelectElement;
    this.weatherSelect = find("#hud-weather") as HTMLSelectElement;
    this.seasonSelect = find("#hud-season") as HTMLSelectElement;
    this.prompts = root.querySelector("#hud-prompts") as HTMLElement;
    this.dash = root.querySelector("#hud-dash");
    this.clock = root.querySelector("#hud-clock");
    this.seasonLabel = root.querySelector("#hud-season-label");
    this.temp = root.querySelector("#hud-temp");
    if (!this.timeSelect || !this.weatherSelect || !this.seasonSelect || !this.prompts) {
      throw new Error("HUD controls are missing");
    }
    this.prefs = loadHudPreferences();
    this.saved = { ...this.prefs };
    this.timeSelect.value = this.prefs.time;
    this.weatherSelect.value = this.prefs.weather;
    this.seasonSelect.value = this.prefs.season;
    this.seasonSelect.addEventListener("change", () => this.persist("season"));
    this.bindEnvironmentButtons();
    this.timeSelect.addEventListener("change", () => this.persist("time"));
    this.weatherSelect.addEventListener("change", () => this.persist("weather"));
    this.setPrompt("");
    this.setDash("");
    this.paintReadout();
  }

  /** Localised season names for the centre HUD readout. */
  setSeasonNamer(namer: (season: Season) => string): void {
    this.seasonName = namer;
    this.paintReadout();
  }

  /** Re-paint clock / season / temp after a language change. */
  refreshReadout(): void {
    this.paintReadout();
  }

  preferences(): HudPreferences {
    return { ...this.prefs };
  }

  /**
   * Shows these choices for this visit only, such as from a shared link: the saved preferences stay as they were,
   * until the player changes that setting by hand.
   */
  applyForSession(choice: Partial<HudPreferences>): void {
    if (isTime(choice.time)) this.timeSelect.value = choice.time;
    if (isWeather(choice.weather)) this.weatherSelect.value = choice.weather;
    if (isSeason(choice.season)) this.seasonSelect.value = choice.season;
    this.prefs = {
      time: this.timeSelect.value as TimePreset,
      weather: this.weatherSelect.value as WeatherPreset,
      season: this.seasonSelect.value as Season,
    };
    this.paintReadout();
    this.onChange?.(this.preferences());
  }

  /** One hand-made change of several settings at once (Back to winter, Make it snow): saved and applied live. */
  choose(choice: Partial<HudPreferences>): void {
    const selects = { time: this.timeSelect, weather: this.weatherSelect, season: this.seasonSelect };
    const next = { ...this.saved };
    for (const key of ["time", "weather", "season"] as const) {
      const value = choice[key];
      if (value === undefined) continue;
      const valid = key === "time" ? isTime(value) : key === "weather" ? isWeather(value) : isSeason(value);
      if (!valid) continue;
      selects[key].value = value;
      (next as Record<string, string>)[key] = value;
    }
    this.saved = saveHudPreferences(next);
    this.syncFromSelects();
  }

  /** Back to what is saved, e.g. after a shared link showed another environment for one visit. */
  restoreSaved(): void {
    this.timeSelect.value = this.saved.time;
    this.weatherSelect.value = this.saved.weather;
    this.seasonSelect.value = this.saved.season;
    this.syncFromSelects();
  }

  /** Notify when the player changes time, weather or season. */
  onPreferencesChange(handler: (prefs: HudPreferences) => void): void {
    this.onChange = handler;
  }

  setPrompt(raw: string): void {
    // A touch screen has no keys: a prompt that names one reads without it (src/ui/touchHints.ts).
    const text = tidyHint(raw);
    this.prompts.hidden = text.length === 0;
    this.prompts.textContent = text;
  }

  /** Campus Dash timer / results line (TEST-502.3). */
  setDash(text: string): void {
    if (!this.dash) return;
    this.dash.hidden = text.length === 0;
    this.dash.textContent = text;
  }

  /** A change by hand: that one setting is saved, over what was saved before, not over a link's values. */
  private persist(changed: keyof HudPreferences): void {
    const value = { time: this.timeSelect, weather: this.weatherSelect, season: this.seasonSelect }[changed].value;
    this.saved = saveHudPreferences({ ...this.saved, [changed]: value });
    this.syncFromSelects();
  }

  private syncFromSelects(): void {
    this.prefs = {
      time: this.timeSelect.value as TimePreset,
      weather: this.weatherSelect.value as WeatherPreset,
      season: this.seasonSelect.value as Season,
    };
    this.paintReadout();
    this.onChange?.(this.preferences());
  }

  /** The big Settings buttons drive the selects (which hold the state), so keyboard and click both end in persist. */
  private bindEnvironmentButtons(): void {
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    const selects = { time: this.timeSelect, weather: this.weatherSelect, season: this.seasonSelect };
    for (const button of document.querySelectorAll<HTMLButtonElement>("[data-env-key]")) {
      button.addEventListener("click", () => {
        const key = button.dataset.envKey as keyof HudPreferences;
        const select = selects[key];
        if (!select || select.value === button.dataset.envValue) return;
        select.value = button.dataset.envValue ?? select.value;
        select.dispatchEvent(new Event("change"));
      });
    }
    document.getElementById("env-back-to-winter")?.addEventListener("click", () => this.choose({ ...DEFAULTS }));
    document.getElementById("env-make-snow")?.addEventListener("click", () => this.choose({ season: "winter", weather: "snow" }));
  }

  private paintReadout(): void {
    if (this.clock) this.clock.textContent = TIME_CLOCK[this.prefs.time];
    if (this.temp) this.temp.textContent = TEMP_C[this.prefs.season][this.prefs.weather];
    if (this.seasonLabel) this.seasonLabel.textContent = this.seasonName(this.prefs.season);
    document.documentElement.dataset.season = this.prefs.season;
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    for (const button of document.querySelectorAll<HTMLButtonElement>("[data-env-key]")) {
      const key = button.dataset.envKey as keyof HudPreferences;
      button.setAttribute("aria-pressed", String(this.prefs[key] === button.dataset.envValue));
    }
    const hint = document.getElementById("env-hint");
    if (hint) hint.hidden = this.prefs.season === "winter";
  }
}
