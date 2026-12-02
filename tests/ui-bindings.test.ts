/** FEAT-104.5: remapping, overlaps, Reset Keys, persistence. */
import { afterEach, describe, expect, it } from "vitest";
import {
  ACTIONS,
  DEFAULT_BINDINGS,
  Input,
  type BindingMap,
} from "../src/player/input.ts";
import { passportEnglish, passportFrench } from "../src/ui/passport/strings.ts";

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

/** Minimal Window stand-in: Input only needs addEventListener. */
function fakeWindow(): Window {
  return new EventTarget() as unknown as Window;
}

describe("FEAT-104.5 input remapping", () => {
  afterEach(() => {
    memory.clear();
  });

  it("loads SPEC default bindings", () => {
    installStorage();
    const input = new Input(fakeWindow());
    expect(input.getBindings().forward).toEqual([...DEFAULT_BINDINGS.forward]);
    expect(input.getBindings().jump).toEqual([...DEFAULT_BINDINGS.jump]);
  });

  it("remaps a key, steals it from conflicting actions, and persists", () => {
    installStorage();
    const input = new Input(fakeWindow());
    expect(input.setBinding("jump", 0, "KeyJ")).toEqual({ ok: true, displaced: ["snowball"] });
    expect(input.getBindings().jump).toEqual(["KeyJ"]);
    for (const action of ACTIONS) {
      if (action === "jump") continue;
      expect(input.getBindings()[action].includes("KeyJ"), action).toBe(false);
    }
    // Steal W from forward onto jump slot 1 — forward keeps ArrowUp only.
    expect(input.setBinding("jump", 1, "KeyW")).toEqual({ ok: true, displaced: ["forward"] });
    expect(input.getBindings().forward.includes("KeyW")).toBe(false);
    expect(input.getBindings().forward.includes("ArrowUp")).toBe(true);

    const again = new Input(fakeWindow());
    expect(again.getBindings().jump).toEqual(["KeyJ", "KeyW"]);
  });

  it("resetBindings restores SPEC defaults and clears storage", () => {
    installStorage();
    const input = new Input(fakeWindow());
    input.setBinding("forward", 0, "KeyI");
    input.resetBindings();
    expect(input.getBindings().forward).toEqual([...DEFAULT_BINDINGS.forward]);
    const fresh = new Input(fakeWindow());
    expect(fresh.getBindings().forward).toEqual([...DEFAULT_BINDINGS.forward]);
  });

  it("accepts an initial binding map without reading storage", () => {
    installStorage();
    memory.set("mcgill.bindings.v1", JSON.stringify({ sprint: ["KeyZ"] }));
    const custom = {} as BindingMap;
    for (const action of ACTIONS) custom[action] = [...DEFAULT_BINDINGS[action]];
    custom.sprint = ["KeyK"];
    const input = new Input(fakeWindow(), custom);
    expect(input.getBindings().sprint).toEqual(["KeyK"]);
  });
});

describe("campus passport key", () => {
  const fresh = (): Input => {
    installStorage();
    return new Input(fakeWindow());
  };

  it("is a remappable action that defaults to K", () => {
    expect(ACTIONS).toContain("campusPassport");
    expect(fresh().getBindings().campusPassport).toEqual(["KeyK"]);
  });

  it("reports a free key without displaced actions", () => {
    expect(fresh().setBinding("jump", 0, "F9")).toEqual({ ok: true });
  });

  it("names the English and French labels of the action that lost the key", async () => {
    const { messages } = await import("../src/ui/locale.ts");
    const { KEY_BINDING_ROWS } = await import("../src/ui/bindingRows.ts");
    expect(messages.en.bindTaken).toBeTruthy();
    expect(messages.fr.bindTaken).toBeTruthy();
    expect(messages.fr.bindTaken).not.toBe(messages.en.bindTaken);
    const row = KEY_BINDING_ROWS.find((candidate) => candidate.action === "toggleMap")!;
    expect(messages.en[row.label]).not.toBe(messages.fr[row.label]);
  });

  it("steals a key from another action, like every other action", () => {
    const input = fresh();
    expect(input.setBinding("campusPassport", 0, "KeyM")).toEqual({ ok: true, displaced: ["toggleMap"] });
    expect(input.getBindings().campusPassport).toEqual(["KeyM"]);
    expect(input.getBindings().toggleMap.includes("KeyM")).toBe(false);
    expect(input.setBinding("jump", 1, "KeyM")).toEqual({ ok: true, displaced: ["campusPassport"] });
    expect(input.getBindings().campusPassport.includes("KeyM")).toBe(false);
  });

  it("does not take K back from an action the player gave it to", () => {
    installStorage();
    memory.set("mcgill.bindings.v1", JSON.stringify({ sprint: ["KeyK"] }));
    const input = new Input(fakeWindow());
    expect(input.getBindings().sprint).toEqual(["KeyK"]);
    expect(input.getBindings().campusPassport).toEqual([]);
  });

  it("has settings row text in English and French", () => {
    for (const table of [passportEnglish, passportFrench] as Record<string, string>[]) {
      expect(table.bindCampusPassport).toBeTruthy();
      expect(table.bindOthersNote).toBeTruthy();
    }
    expect(passportFrench.bindCampusPassport).not.toBe(passportEnglish.bindCampusPassport);
  });
});

describe("keys owned by raw listeners", () => {
  const RAW = ["Enter", "Slash", "KeyN", "KeyT"];
  const fresh = (): Input => {
    installStorage();
    return new Input(fakeWindow());
  };

  it("lists Enter, Slash, N and T as reserved", async () => {
    const { RESERVED_KEYS } = await import("../src/player/input.ts");
    expect([...RESERVED_KEYS].sort()).toEqual([...RAW].sort());
  });

  it("gives no default action a reserved key", () => {
    for (const action of ACTIONS) for (const code of RAW) expect(DEFAULT_BINDINGS[action]).not.toContain(code);
  });

  it("refuses to bind a reserved key, with a Key taken message in both languages", async () => {
    const { messages } = await import("../src/ui/locale.ts");
    for (const code of RAW) {
      const input = fresh();
      const before = input.getBindings();
      expect(input.setBinding("jump", 0, code)).toEqual({ ok: false, reason: "reserved" });
      expect(input.getBindings()).toEqual(before);
    }
    expect(messages.en.bindReserved).toMatch(/^Key taken/);
    expect(messages.fr.bindReserved).toMatch(/^Touche prise/);
  });

  it("drops a reserved key saved by an older version", () => {
    installStorage();
    memory.set("mcgill.bindings.v1", JSON.stringify({ tennis: ["Enter"] }));
    expect(new Input(fakeWindow()).getBindings().tennis).toEqual(DEFAULT_BINDINGS.tennis);
  });
});
