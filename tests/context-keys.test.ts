/** Fly on X and the snowball on C: defaults, the alternates (5, J), saved profiles, and Fun Mode precedence. */
import { describe, expect, it } from "vitest";
import { ACTIONS, CONTEXT_SPLIT_OVERLAPS, DEFAULT_BINDINGS, Input } from "../src/player/input.ts";
import { DEFAULT_FUN_SETTINGS, funWinnerApplies } from "../src/ui/funSettings.ts";

const memory = new Map<string, string>();
function installStorage(saved?: Record<string, string[]>): void {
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
  it("fly is X then 5, the snowball is C then J", () => {
    expect(DEFAULT_BINDINGS.fly).toEqual(["KeyX", "Digit5"]);
    expect(DEFAULT_BINDINGS.snowball).toEqual(["KeyC", "KeyJ"]);
  });

  it("only the documented context-split pairs share a default key", () => {
    expect(CONTEXT_SPLIT_OVERLAPS.map((p) => p.join("+"))).toEqual(["fly+glider", "snowball+chargeJump", "snowball+releaseLedge"]);
    const shared = new Set<string>();
    for (const a of ACTIONS) for (const b of ACTIONS) {
      if (a >= b) continue;
      if (DEFAULT_BINDINGS[a].some((code) => DEFAULT_BINDINGS[b].includes(code))) shared.add(`${a}+${b}`);
    }
    expect([...shared].sort()).toEqual(["chargeJump+releaseLedge", "chargeJump+snowball", "fly+glider", "releaseLedge+snowball"]);
  });

  it("both alternates still fire the actions", () => {
    installStorage();
    const { input, win } = make();
    const fired: string[] = [];
    input.onPress("fly", () => fired.push("fly"));
    input.onPress("snowball", () => fired.push("snowball"));
    for (const code of ["KeyX", "Digit5", "KeyC", "KeyJ"]) press(win, code);
    expect(fired).toEqual(["fly", "fly", "snowball", "snowball"]);
  });
});

describe("saved profiles", () => {
  it("a profile saved with the old defaults moves to the new ones", () => {
    installStorage({ ...fullMap(), fly: ["Digit5"], snowball: ["KeyJ"] });
    const bindings = make().input.getBindings();
    expect(bindings.fly).toEqual(["KeyX", "Digit5"]);
    expect(bindings.snowball).toEqual(["KeyC", "KeyJ"]);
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
    expect(bindings.snowball).toEqual(["KeyC", "KeyJ"]);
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
    for (const code of ["KeyX", "KeyC", "Digit5", "KeyJ"]) press(win, code);
    expect(fired).toEqual(["fly", "snowball"]);
    active = false;
    fired.length = 0;
    for (const code of ["KeyX", "KeyC"]) press(win, code);
    expect(fired).toEqual(["fly", "snowball"]);
  });
});
