const STORAGE_KEY = "mcgill.hud.v1";

export type TimePreset = "day" | "dusk" | "night";
export type WeatherPreset = "clear" | "overcast" | "snow";

export interface HudPreferences {
  time: TimePreset;
  weather: WeatherPreset;
}

const DEFAULTS: HudPreferences = { time: "dusk", weather: "clear" };

function isTime(value: unknown): value is TimePreset {
  return value === "day" || value === "dusk" || value === "night";
}

function isWeather(value: unknown): value is WeatherPreset {
  return value === "clear" || value === "overcast" || value === "snow";
}

export function loadHudPreferences(): HudPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<HudPreferences>;
    return {
      time: isTime(parsed.time) ? parsed.time : DEFAULTS.time,
      weather: isWeather(parsed.weather) ? parsed.weather : DEFAULTS.weather,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveHudPreferences(prefs: HudPreferences): HudPreferences {
  const next: HudPreferences = {
    time: isTime(prefs.time) ? prefs.time : DEFAULTS.time,
    weather: isWeather(prefs.weather) ? prefs.weather : DEFAULTS.weather,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Session still keeps the selection.
  }
  return next;
}

/** Gameplay HUD strip: time, weather, and interaction prompts (SPEC §7.2). */
export class GameHud {
  private readonly timeSelect: HTMLSelectElement;
  private readonly weatherSelect: HTMLSelectElement;
  private readonly prompts: HTMLElement;
  private readonly dash: HTMLElement | null;
  private prefs: HudPreferences;
  private onChange: ((prefs: HudPreferences) => void) | null = null;

  constructor(root: HTMLElement) {
    this.timeSelect = root.querySelector("#hud-time") as HTMLSelectElement;
    this.weatherSelect = root.querySelector("#hud-weather") as HTMLSelectElement;
    this.prompts = root.querySelector("#hud-prompts") as HTMLElement;
    this.dash = root.querySelector("#hud-dash");
    if (!this.timeSelect || !this.weatherSelect || !this.prompts) {
      throw new Error("HUD controls are missing");
    }
    this.prefs = loadHudPreferences();
    this.timeSelect.value = this.prefs.time;
    this.weatherSelect.value = this.prefs.weather;
    this.timeSelect.addEventListener("change", () => this.persist());
    this.weatherSelect.addEventListener("change", () => this.persist());
    this.setPrompt("");
    this.setDash("");
  }

  preferences(): HudPreferences {
    return { ...this.prefs };
  }

  /** Notify when the player changes time or weather. */
  onPreferencesChange(handler: (prefs: HudPreferences) => void): void {
    this.onChange = handler;
  }

  setPrompt(text: string): void {
    this.prompts.hidden = text.length === 0;
    this.prompts.textContent = text;
  }

  /** Campus Dash timer / results line (TEST-502.3). */
  setDash(text: string): void {
    if (!this.dash) return;
    this.dash.hidden = text.length === 0;
    this.dash.textContent = text;
  }

  private persist(): void {
    this.prefs = saveHudPreferences({
      time: this.timeSelect.value as TimePreset,
      weather: this.weatherSelect.value as WeatherPreset,
    });
    this.onChange?.(this.preferences());
  }
}
