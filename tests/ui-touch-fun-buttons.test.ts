/** FEAT-401.9: Fun Mode ability flags gate the conditional touch buttons. */
import { describe, expect, it } from "vitest";
import { DEFAULT_FUN_SETTINGS, toPlayerAbilities } from "../src/ui/funSettings.ts";

/** Mirrors main.ts syncFunTouch / TouchControls.setFunButtons inputs. */
function funTouchFlags(settings: typeof DEFAULT_FUN_SETTINGS): { webSwing: boolean; glider: boolean } {
  const abilities = toPlayerAbilities(settings);
  return {
    webSwing: abilities.webSwing === true,
    glider: settings.enabled && settings.abilities.glider,
  };
}

describe("FEAT-401.9 conditional touch buttons", () => {
  it("keeps swing/glider off while Fun Mode is disabled", () => {
    expect(funTouchFlags(DEFAULT_FUN_SETTINGS)).toEqual({ webSwing: false, glider: false });
  });

  it("shows swing/glider only for enabled Fun abilities", () => {
    expect(funTouchFlags({
      enabled: true,
      abilities: { ...DEFAULT_FUN_SETTINGS.abilities, webSwing: true, glider: false },
    })).toEqual({ webSwing: true, glider: false });
    expect(funTouchFlags({
      enabled: true,
      abilities: { ...DEFAULT_FUN_SETTINGS.abilities, webSwing: false, glider: true },
    })).toEqual({ webSwing: false, glider: true });
  });
});
