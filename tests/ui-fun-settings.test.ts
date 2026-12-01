/** FEAT-401.1 Fun Mode registry persistence and PlayerAbilities mapping. */
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_FUN_SETTINGS,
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

  it("persists the master switch and per-ability toggles", () => {
    installStorage();
    const saved = saveFunSettings({
      enabled: true,
      abilities: {
        ...DEFAULT_FUN_SETTINGS.abilities,
        wallRun: false,
        glider: false,
      },
    });
    expect(loadFunSettings()).toEqual(saved);
    expect(toPlayerAbilities(saved)).toEqual({
      webSwing: true,
      wallRun: false,
      doubleJump: true,
      glider: false,
      ledgeGrab: true,
      chargeJump: true,
      roll: true,
    });
  });

  it("ignores ability toggles while the master switch is off", () => {
    expect(toPlayerAbilities({
      enabled: false,
      abilities: { ...DEFAULT_FUN_SETTINGS.abilities },
    })).toEqual({});
  });
});
