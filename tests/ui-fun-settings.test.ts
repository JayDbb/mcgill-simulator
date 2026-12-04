/** FEAT-401.1 Fun Mode registry persistence and PlayerAbilities mapping. */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_FUN_SETTINGS,
  FUN_ABILITY_IDS,
  funFeatureId,
  loadFunSettings,
  saveFunSettings,
  toPlayerAbilities,
} from "../src/ui/funSettings.ts";

const memory = new Map<string, string>();

function installStorage(): void {
  memory.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
      removeItem: (key: string) => { memory.delete(key); },
    },
  });
}

describe("FEAT-401.1 fun settings", () => {
  afterEach(() => {
    memory.clear();
  });

  it("defaults Fun Mode off and maps an empty ability bag", () => {
    installStorage();
    expect(loadFunSettings()).toEqual(DEFAULT_FUN_SETTINGS);
    expect(toPlayerAbilities(DEFAULT_FUN_SETTINGS)).toEqual({});
  });

  it("ignores a saved master switch and toggles (Fun Mode is withdrawn) and clears them", () => {
    installStorage();
    memory.set("mcgill.fun.v1", JSON.stringify({ enabled: true, abilities: { ...DEFAULT_FUN_SETTINGS.abilities, glider: true } }));
    const loaded = loadFunSettings();
    expect(loaded.enabled).toBe(false);
    expect(toPlayerAbilities(loaded)).toEqual({});
    expect(memory.has("mcgill.fun.v1")).toBe(false);
  });

  it("cannot be switched on: saving enabled returns off and stores nothing", () => {
    installStorage();
    const saved = saveFunSettings({ enabled: true, abilities: { ...DEFAULT_FUN_SETTINGS.abilities } });
    expect(saved.enabled).toBe(false);
    expect(toPlayerAbilities(saved)).toEqual({});
    expect(memory.has("mcgill.fun.v1")).toBe(false);
  });

  it("has no Fun Mode controls in the Settings markup", () => {
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    expect(html).not.toMatch(/fun-master|data-fun-ability|fun-settings|Enable Fun Mode/);
  });

  it("ignores ability toggles while the master switch is off", () => {
    expect(toPlayerAbilities({
      enabled: false,
      abilities: { ...DEFAULT_FUN_SETTINGS.abilities },
    })).toEqual({});
  });
});

describe("funFeatureId", () => {
  it("gives every ability an id the feature registry accepts", () => {
    for (const id of FUN_ABILITY_IDS) expect(funFeatureId(id)).toMatch(/^[a-z][a-z0-9-]*$/);
    expect(funFeatureId("webSwing")).toBe("fun-web-swing");
  });
});
