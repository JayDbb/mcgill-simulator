/** FEAT-220: the quick menu's entries and keyboard, with no DOM. */
import { describe, expect, it } from "vitest";
import { menuEntries, menuKey, keyIcon, keyLabel } from "../src/features/menuModel.ts";
import { FeatureRegistry, type Feature, type FeatureContext } from "../src/features/registry.ts";
import { ACTIONS, DEFAULT_BINDINGS } from "../src/player/input.ts";
import { KEY_BINDING_ROWS } from "../src/ui/bindingRows.ts";

const CTX: FeatureContext = { inGame: true, playing: true, onFoot: true, season: "winter", x: 0, z: 0, now: 0 };

const feature = (id: string, patch: Partial<Feature> = {}): Feature => ({
  id, title: { en: id, fr: `${id}-fr` }, isActive: () => false, start() {}, stop() {}, ...patch,
});

describe("FEAT-220 menu entries", () => {
  it("lists available features with the player's own key", () => {
    const registry = new FeatureRegistry({ context: () => CTX, language: () => "fr" });
    registry.register(feature("sled", { action: "sled" }));
    registry.register(feature("whereis", { action: "whereIs" }));
    registry.register(feature("plain"));
    registry.register(feature("summer-only", { where: { season: ["summer"] } }));
    const bindings = { ...DEFAULT_BINDINGS, whereIs: ["KeyN"] };
    expect(menuEntries(registry, bindings)).toEqual([
      { id: "sled", title: "sled-fr", key: "L", active: false },
      { id: "whereis", title: "whereis-fr", key: "N", active: false },
      { id: "plain", title: "plain-fr", key: null, active: false },
    ]);
  });

  it("shows a running feature even where it could not start", () => {
    const registry = new FeatureRegistry({ context: () => ({ ...CTX, season: "summer" }), language: () => "en" });
    registry.register(feature("sled", { where: { season: ["winter"] }, isActive: () => true }));
    expect(menuEntries(registry, DEFAULT_BINDINGS).map((e) => [e.id, e.active])).toEqual([["sled", true]]);
  });

  it("names keys plainly", () => {
    expect(keyLabel("KeyL")).toBe("L");
    expect(keyLabel("Digit4")).toBe("4");
    expect(keyLabel("ArrowUp")).toBe("Up");
    expect(keyLabel("ShiftLeft")).toBe("Shift");
    expect(keyLabel(undefined)).toBeNull();
  });
});

describe("FEAT-220 menu keyboard", () => {
  const close = ["KeyZ"];
  it("moves focus with the arrows, wrapping, and with Home and End", () => {
    expect(menuKey("ArrowDown", -1, 3, close)).toEqual({ kind: "focus", index: 0 });
    expect(menuKey("ArrowDown", 2, 3, close)).toEqual({ kind: "focus", index: 0 });
    expect(menuKey("ArrowUp", 0, 3, close)).toEqual({ kind: "focus", index: 2 });
    expect(menuKey("ArrowUp", -1, 3, close)).toEqual({ kind: "focus", index: 2 });
    expect(menuKey("Home", 2, 3, close)).toEqual({ kind: "focus", index: 0 });
    expect(menuKey("End", 0, 3, close)).toEqual({ kind: "focus", index: 2 });
  });

  it("closes on Escape and on the menu key, even with no entries", () => {
    expect(menuKey("Escape", 1, 3, close)).toEqual({ kind: "close" });
    expect(menuKey("KeyZ", 1, 3, close)).toEqual({ kind: "close" });
    expect(menuKey("Escape", -1, 0, close)).toEqual({ kind: "close" });
    expect(menuKey("KeyQ", 1, 3, ["KeyQ"])).toEqual({ kind: "close" });
  });

  it("leaves Enter, Space and Tab to the buttons and the focus trap", () => {
    for (const code of ["Enter", "Space", "Tab", "KeyW", "KeyL"]) expect(menuKey(code, 0, 3, close)).toEqual({ kind: "none" });
    expect(menuKey("ArrowDown", -1, 0, close)).toEqual({ kind: "none" });
  });
});

describe("key icons", () => {
  it("draws arrows and shift as marks, and letters as themselves", () => {
    expect(keyIcon("KeyW")).toBe("W");
    expect(keyIcon("ArrowUp")).toBe("↑");
    expect(keyIcon("ShiftLeft")).toBe("⇧");
    expect(keyIcon("Space")).toBe("␣");
    expect(keyIcon(undefined)).toBeNull();
    expect(keyLabel("ArrowUp")).toBe("Up");
  });
});

describe("FEAT-220 menu key binding", () => {
  it("is a remappable action with a default no other action uses and a row in Settings", () => {
    expect(ACTIONS).toContain("menu");
    const key = DEFAULT_BINDINGS.menu[0]!;
    for (const action of ACTIONS) if (action !== "menu") expect(DEFAULT_BINDINGS[action]).not.toContain(key);
    expect(KEY_BINDING_ROWS.some((row) => row.action === "menu")).toBe(true);
  });
});
