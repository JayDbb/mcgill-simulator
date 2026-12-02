/** FEAT-401 wiring: main.ts hands the cached Fun Mode abilities to stepPlayer. */
import { beforeEach, describe, expect, it } from "vitest";
import { createPlayer, stepPlayer, type PlayerState } from "../src/player/controller.ts";
import type { Action } from "../src/player/input.ts";
import { buildStepArgs } from "../src/player/stepArgs.ts";
import {
  currentFunAbilities,
  DEFAULT_FUN_SETTINGS,
  onFunSettingsChange,
  refreshFunSettings,
  setFunSettings,
} from "../src/ui/funSettings.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const memory = new Map<string, string>();
beforeEach(() => {
  memory.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => { memory.set(k, v); },
      removeItem: (k: string) => { memory.delete(k); },
    },
  });
  refreshFunSettings();
});

const keys = (down: Action[]) => ({
  isDown: (a: Action) => down.includes(a),
  axis: (p: Action, n: Action) => Number(down.includes(p)) - Number(down.includes(n)),
});

function glideStep(): PlayerState {
  const world = flatWorld();
  const collision = new FootprintCollision(world);
  const base = createPlayer(collision, 0, 0);
  const before: PlayerState = { ...base, position: { ...base.position, y: 10 }, mode: "air", verticalSpeed: -2, facing: 0 };
  const { intent, abilities } = buildStepArgs(keys(["glider"]), currentFunAbilities(), { snowed: false, jumpQueued: false, cameraYaw: 0 });
  return stepPlayer(before, intent, collision, world.bounds, 0.25, abilities);
}

describe("Fun Mode abilities reach stepPlayer", () => {
  it("default settings give no abilities", () => {
    expect(currentFunAbilities()).toEqual({});
  });

  it("master on enables every ability", () => {
    setFunSettings({ ...DEFAULT_FUN_SETTINGS, enabled: true });
    expect(Object.values(currentFunAbilities()).every((v) => v === true)).toBe(true);
    expect(currentFunAbilities().glider).toBe(true);
  });

  it("glider key in the air glides only with Fun Mode on", () => {
    const off = glideStep();
    setFunSettings({ ...DEFAULT_FUN_SETTINGS, enabled: true });
    const on = glideStep();
    expect(on.verticalSpeed).toBeGreaterThan(off.verticalSpeed);
    expect(on.position.y).toBeGreaterThan(off.position.y);
  });

  it("a snowed-under player gets no movement intent", () => {
    const { intent } = buildStepArgs(keys(["forward", "jump", "sprint"]), {}, { snowed: true, jumpQueued: true, cameraYaw: 1 });
    expect(intent).toMatchObject({ forward: 0, jump: false, sprint: false, cameraYaw: 1 });
  });

  it("settings changes update the cached abilities and notify", () => {
    const seen: boolean[] = [];
    const off = onFunSettingsChange(() => seen.push(Boolean(currentFunAbilities().webSwing)));
    const first = currentFunAbilities();
    expect(currentFunAbilities()).toBe(first);
    setFunSettings({ enabled: true, abilities: { ...DEFAULT_FUN_SETTINGS.abilities, webSwing: false } });
    expect(currentFunAbilities().webSwing).toBe(false);
    expect(currentFunAbilities().glider).toBe(true);
    memory.set("mcgill.fun.v1", JSON.stringify({ enabled: false }));
    refreshFunSettings();
    expect(currentFunAbilities()).toEqual({});
    off();
    expect(seen).toEqual([false, false, false]);
  });
});
