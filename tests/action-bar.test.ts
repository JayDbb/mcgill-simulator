/** The bottom action bar's slot selection and order, from registry state (no DOM). */
import { describe, expect, it } from "vitest";
import { barSlots, CAMERA_PRIORITY, cameraSlotCount, keyCap, slotsSignature } from "../src/features/actionBarModel.ts";
import { ICON_IDS, ICON_MAPS } from "../src/features/barIcons.ts";
import { FeatureRegistry, type Feature, type FeatureContext, type Language } from "../src/features/registry.ts";
import { DEFAULT_BINDINGS } from "../src/player/input.ts";

const BASE: FeatureContext = { inGame: true, playing: true, onFoot: true, season: "winter", x: 0, z: 0, now: 0 };

function setup(patch: Partial<FeatureContext> = {}, language: Language = "en") {
  const state = { ctx: { ...BASE, ...patch }, language };
  const registry = new FeatureRegistry({ context: () => state.ctx, language: () => state.language });
  return { registry, state };
}

function fake(id: string, patch: Partial<Feature> = {}): Feature & { on: boolean } {
  const f: Feature & { on: boolean } = {
    id,
    title: { en: id.toUpperCase(), fr: `${id}-fr` },
    on: false,
    bar: { icon: "dot" },
    isActive: (): boolean => f.on,
    start: () => { f.on = true; },
    stop: () => { f.on = false; },
    ...patch,
  };
  return f;
}

const ids = (slots: ReturnType<typeof barSlots>): string[] => slots.map((s) => s.id);

describe("action bar slots", () => {
  it("always has the six core slots in order, Menu last", () => {
    const { registry } = setup();
    const slots = barSlots(registry, DEFAULT_BINDINGS);
    expect(ids(slots)).toEqual(["move", "sprint", "jump", "bike", "interact", "menu"]);
    expect(slots.map((s) => s.key)).toEqual(["WASD", "Shift", "Space", "E", "F", "Z"]);
    expect(slots.map((s) => s.label)).toEqual(["Move", "Sprint", "Jump", "Bike", "Use", "Menu"]);
    expect(slots.every((s) => s.kind === "core")).toBe(true);
  });

  it("puts context slots between Use and Menu, highest contextPriority first, ties in registration order", () => {
    const { registry } = setup();
    registry.register(fake("a", { contextPriority: 1 }));
    registry.register(fake("b", { contextPriority: 20 }));
    registry.register(fake("c"));
    registry.register(fake("d"));
    expect(ids(barSlots(registry, DEFAULT_BINDINGS))).toEqual(["move", "sprint", "jump", "bike", "interact", "b", "a", "c", "d", "menu"]);
  });

  it("shows at most maxContext context slots, available ones before dimmed ones", () => {
    const { registry } = setup({ season: "summer" });
    registry.register(fake("dim1", { contextPriority: 50, where: { season: ["winter"] } }));
    registry.register(fake("low1", { contextPriority: 0 }));
    registry.register(fake("low2", { contextPriority: 1 }));
    registry.register(fake("low3", { contextPriority: 2 }));
    const slots = barSlots(registry, DEFAULT_BINDINGS, { maxContext: 3 });
    expect(ids(slots).filter((id) => id.startsWith("low") || id.startsWith("dim"))).toEqual(["low3", "low2", "low1"]);
    const wide = barSlots(registry, DEFAULT_BINDINGS, { maxContext: 5 });
    expect(ids(wide)).toContain("dim1");
    expect(ids(wide).indexOf("dim1")).toBeLessThan(ids(wide).indexOf("low3"));
  });

  it("dims a relevant feature that does not work here and says why (both languages)", () => {
    const { registry, state } = setup({ season: "summer" });
    registry.register(fake("snowball", { where: { season: ["winter"] } }));
    registry.register(fake("tennis", { where: { near: () => false }, bar: { icon: "tennis", hint: { en: "Stand on a court", fr: "Place-toi sur un court" } } }));
    let slots = barSlots(registry, DEFAULT_BINDINGS);
    const snow = slots.find((s) => s.id === "snowball")!;
    const tennis = slots.find((s) => s.id === "tennis")!;
    expect(snow).toMatchObject({ state: "unavailable", reason: "Winter only" });
    expect(tennis).toMatchObject({ state: "unavailable", reason: "Stand on a court" });
    state.language = "fr";
    slots = barSlots(registry, DEFAULT_BINDINGS);
    expect(slots.find((s) => s.id === "snowball")!.reason).toBe("Hiver seulement");
    expect(slots.find((s) => s.id === "tennis")!.reason).toBe("Place-toi sur un court");
    expect(slots.find((s) => s.id === "move")!.label).toBe("Bouger");
    expect(slots.find((s) => s.id === "sprint")!.key).toBe("Maj");
  });

  it("marks a running feature active and an available one ready", () => {
    const { registry } = setup();
    const f = registry.register(fake("sled"));
    expect(barSlots(registry, DEFAULT_BINDINGS).find((s) => s.id === "sled")!.state).toBe("ready");
    f.on = true;
    expect(barSlots(registry, DEFAULT_BINDINGS).find((s) => s.id === "sled")!.state).toBe("active");
  });

  it("makes Use follow the context action: dimmed with nothing to use, named after the target otherwise", () => {
    const { registry } = setup();
    let slots = barSlots(registry, DEFAULT_BINDINGS);
    expect(slots.find((s) => s.id === "interact")).toMatchObject({ state: "unavailable", reason: "Nothing to use here" });
    registry.register(fake("bike", { contextPriority: 20, bar: { icon: "bike", label: { en: "Ride", fr: "Rouler" } } }));
    slots = barSlots(registry, DEFAULT_BINDINGS);
    expect(slots.find((s) => s.id === "interact")).toMatchObject({ state: "ready", label: "Ride" });
  });

  it("keeps the bar up under a panel and reads the player's own keys", () => {
    const { registry } = setup({ playing: false });
    registry.register(fake("sled"));
    const bindings = { ...DEFAULT_BINDINGS, sled: ["KeyL"], menu: ["KeyM"], sprint: ["KeyV"] };
    const slots = barSlots(registry, bindings);
    expect(slots.find((s) => s.id === "sled")!.state).toBe("ready");
    expect(slots.find((s) => s.id === "menu")!.key).toBe("M");
    expect(slots.find((s) => s.id === "sprint")!.key).toBe("V");
  });

  it("skips features without a bar entry and unlisted ones", () => {
    const { registry } = setup();
    registry.register(fake("plain", { bar: undefined }));
    registry.register(fake("hidden", { unlisted: true }));
    expect(ids(barSlots(registry, DEFAULT_BINDINGS))).toEqual(["move", "sprint", "jump", "bike", "interact", "menu"]);
  });

  it("changes its signature when what is drawn changes", () => {
    const { registry } = setup();
    const f = registry.register(fake("sled"));
    const a = slotsSignature(barSlots(registry, DEFAULT_BINDINGS));
    expect(slotsSignature(barSlots(registry, DEFAULT_BINDINGS))).toBe(a);
    f.on = true;
    expect(slotsSignature(barSlots(registry, DEFAULT_BINDINGS))).not.toBe(a);
  });

  it("names Shift and Space in words and has a pixel icon for every id", () => {
    expect(keyCap("ShiftLeft", "en")).toBe("Shift");
    expect(keyCap("Space", "fr")).toBe("Espace");
    expect(keyCap("KeyE", "en")).toBe("E");
    expect(keyCap(undefined, "en")).toBeNull();
    for (const id of ICON_IDS) {
      const rows = ICON_MAPS[id];
      expect(rows, id).toHaveLength(10);
      for (const row of rows) expect(row, id).toHaveLength(10);
    }
  });
});

describe("camera slots", () => {
  it("priority order is V, Q and the narrower the bar the fewer are kept (first ones survive)", () => {
    expect([...CAMERA_PRIORITY]).toEqual(["camera", "swapShoulder"]);
    // A narrow window keeps V; 1280x720 and wider add the shoulder.
    for (const [width, count] of [[900, 1], [1280, 2], [1366, 2], [1920, 2]] as const) expect(cameraSlotCount(width), String(width)).toBe(count);
  });

  it("sit between the context slots and Menu, with the real keys, and none by default", () => {
    const { registry } = setup();
    expect(ids(barSlots(registry, DEFAULT_BINDINGS))).not.toContain("camera");
    const slots = barSlots(registry, DEFAULT_BINDINGS, { cameraSlots: 2 });
    expect(ids(slots)).toEqual(["move", "sprint", "jump", "bike", "interact", "camera", "swapShoulder", "menu"]);
    expect(slots.slice(5, 7).map((s) => s.key)).toEqual(["V", "Q"]);
    expect(barSlots(registry, { ...DEFAULT_BINDINGS, camera: ["KeyU"] }, { cameraSlots: 1 }).find((s) => s.id === "camera")!.key).toBe("U");
  });

  it("first person lights the V slot and reads Camera, full name Third person", () => {
    const { registry, state } = setup();
    let v = barSlots(registry, DEFAULT_BINDINGS, { cameraSlots: 2 }).find((s) => s.id === "camera")!;
    expect([v.label, v.full, v.state]).toEqual(["1st person", "First person", "ready"]);
    v = barSlots(registry, DEFAULT_BINDINGS, { cameraSlots: 2, firstPerson: true }).find((s) => s.id === "camera")!;
    expect([v.label, v.full, v.state]).toEqual(["3rd person", "Third person", "active"]);
    state.language = "fr";
    expect(barSlots(registry, DEFAULT_BINDINGS, { cameraSlots: 2 }).find((s) => s.id === "camera")!).toMatchObject({ label: "1re pers.", full: "Vue subjective" });
  });
});
