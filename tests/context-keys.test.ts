/** Fly on X and the snowball on C: defaults, the alternates (5, J), saved profiles, and Fun Mode precedence. */
import { describe, expect, it } from "vitest";
import { ACTIONS, CONTEXT_SPLIT_OVERLAPS, DEFAULT_BINDINGS, Input } from "../src/player/input.ts";
import { DEFAULT_FUN_SETTINGS, funWinnerApplies } from "../src/ui/funSettings.ts";

const memory = new Map<string, string>();
function installStorage(saved?: Record<string, unknown>): void {
  memory.clear();
  if (saved) memory.set("mcgill.bindings.v1", JSON.stringify(saved));
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
      removeItem: (key: string) => { memory.delete(key); },
    },
  });
}

function make(): { input: Input; win: EventTarget } {
  const win = new EventTarget();
  return { input: new Input(win as unknown as Window), win };
}
const press = (win: EventTarget, code: string): void => {
  win.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { code, repeat: false }));
  win.dispatchEvent(Object.assign(new Event("keyup"), { code, key: code }));
};
const fullMap = (): Record<string, string[]> => Object.fromEntries(ACTIONS.map((a) => [a, [...DEFAULT_BINDINGS[a]]]));

describe("fly and snowball defaults", () => {
  it("fly is X then 5, the snowball is J only (the mouse throws)", () => {
    expect(DEFAULT_BINDINGS.fly).toEqual(["KeyX", "Digit5"]);
    expect(DEFAULT_BINDINGS.snowball).toEqual(["KeyJ"]);
  });

  it("only the documented context-split pairs share a default key", () => {
    expect(CONTEXT_SPLIT_OVERLAPS.map((p) => p.join("+"))).toEqual(["fly+glider"]);
    const shared = new Set<string>();
    for (const a of ACTIONS) for (const b of ACTIONS) {
      if (a >= b) continue;
      if (DEFAULT_BINDINGS[a].some((code) => DEFAULT_BINDINGS[b].includes(code))) shared.add(`${a}+${b}`);
    }
    expect([...shared].sort()).toEqual(["chargeJump+releaseLedge", "fly+glider"]);
  });

  it("both alternates still fire the actions", () => {
    installStorage();
    const { input, win } = make();
    const fired: string[] = [];
    input.onPress("fly", () => fired.push("fly"));
    input.onPress("snowball", () => fired.push("snowball"));
    for (const code of ["KeyX", "Digit5", "KeyJ"]) press(win, code);
    expect(fired).toEqual(["fly", "fly", "snowball"]);
  });
});

describe("saved profiles", () => {
  it("a profile saved with the old defaults moves to the new ones", () => {
    installStorage({ ...fullMap(), fly: ["Digit5"], snowball: ["KeyJ"] });
    const bindings = make().input.getBindings();
    expect(bindings.fly).toEqual(["KeyX", "Digit5"]);
    expect(bindings.snowball).toEqual(["KeyJ"]);
    expect(bindings.glider).toEqual(["KeyX"]);
  });

  it("custom fly and snowball keys are kept", () => {
    installStorage({ ...fullMap(), fly: ["KeyK"], snowball: ["KeyB", "KeyJ"] });
    const bindings = make().input.getBindings();
    expect(bindings.fly).toEqual(["KeyK"]);
    expect(bindings.snowball).toEqual(["KeyB", "KeyJ"]);
  });

  it("a partial profile without fly or snowball gets the defaults", () => {
    installStorage({ sprint: ["KeyK"] });
    const bindings = make().input.getBindings();
    expect(bindings.fly).toEqual(["KeyX", "Digit5"]);
    expect(bindings.snowball).toEqual(["KeyJ"]);
  });
});

/** What a pre-version-2 build saved with every default untouched: E interact (bike and context), B call bike, F view, V first person. */
const OLD_DEFAULT_PROFILE: Record<string, string[]> = {
  ...Object.fromEntries(ACTIONS.filter((a) => a !== "bike" && a !== "camera").map((a) => [a, [...DEFAULT_BINDINGS[a]]])),
  interact: ["KeyE"], callBike: ["KeyB"], cycleView: ["KeyF"], firstPerson: ["KeyV"],
};

describe("one key per action (bindings version 2)", () => {
  it("fresh profile: E bike (B hidden alternate), F use, V camera, Q shoulder, no key for the old view cycle", () => {
    installStorage();
    const bindings = make().input.getBindings();
    expect(bindings.bike).toEqual(["KeyE", "KeyB"]);
    expect(bindings.interact).toEqual(["KeyF"]);
    expect(bindings.camera).toEqual(["KeyV"]);
    expect(bindings.swapShoulder).toEqual(["KeyQ"]);
    expect(bindings.cycleView).toEqual([]);
  });

  it("saved old defaults move to the new defaults", () => {
    installStorage(OLD_DEFAULT_PROFILE);
    const bindings = make().input.getBindings();
    expect(bindings.bike).toEqual(["KeyE", "KeyB"]);
    expect(bindings.interact).toEqual(["KeyF"]);
    expect(bindings.camera).toEqual(["KeyV"]);
    expect(bindings.cycleView).toEqual([]);
  });

  it("customised actions keep their key", () => {
    installStorage({ ...OLD_DEFAULT_PROFILE, interact: ["KeyR"], cycleView: ["KeyU"], firstPerson: ["KeyC"], callBike: ["Digit9"] });
    const bindings = make().input.getBindings();
    expect(bindings.interact).toEqual(["KeyR"]);
    expect(bindings.cycleView).toEqual(["KeyU"]);
    expect(bindings.camera).toEqual(["KeyC"]);
    expect(bindings.bike).toEqual(["KeyE", "Digit9"]);
  });

  it("a saved version-2 map is taken as is, even with E on something else", () => {
    const saved = fullMap();
    delete saved.bike;
    installStorage({ ...saved, __version: 2, sled: ["KeyE"] });
    const bindings = make().input.getBindings();
    expect(bindings.sled).toEqual(["KeyE"]);
    expect(bindings.bike).toEqual(["KeyB"]);
  });

  it("E acts only on the bike and F only on the context action", () => {
    installStorage();
    const { input, win } = make();
    const fired: string[] = [];
    input.onPress("bike", () => fired.push("bike"));
    input.onPress("interact", () => fired.push("use"));
    press(win, "KeyE");
    press(win, "KeyB");
    press(win, "KeyF");
    expect(fired).toEqual(["bike", "bike", "use"]);
  });
});

describe("Fun Mode precedence", () => {
  const on = { ...DEFAULT_FUN_SETTINGS, enabled: true };

  it("applies per context", () => {
    expect(funWinnerApplies("glider", "air", on)).toBe(true);
    expect(funWinnerApplies("glider", "ground", on)).toBe(false);
    expect(funWinnerApplies("glider", "air", DEFAULT_FUN_SETTINGS)).toBe(false);
    expect(funWinnerApplies("chargeJump", "ground", on)).toBe(true);
    expect(funWinnerApplies("releaseLedge", "hang", on)).toBe(true);
    expect(funWinnerApplies("releaseLedge", "ground", on)).toBe(false);
  });

  it("the shared key goes to the winner, the alternate still works", () => {
    installStorage();
    const { input, win } = make();
    let active = true;
    for (const [action, winner] of CONTEXT_SPLIT_OVERLAPS) input.suppress(action, winner, () => active);
    const fired: string[] = [];
    input.onPress("fly", () => fired.push("fly"));
    input.onPress("snowball", () => fired.push("snowball"));
    for (const code of ["KeyX", "Digit5", "KeyJ"]) press(win, code);
    expect(fired).toEqual(["fly", "snowball"]);
    active = false;
    fired.length = 0;
    for (const code of ["KeyX", "KeyJ"]) press(win, code);
    expect(fired).toEqual(["fly", "snowball"]);
  });
});
