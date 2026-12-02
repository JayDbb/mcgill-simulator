/** FEAT-220: the feature registry, with no DOM. */
import { describe, expect, it } from "vitest";
import { FeatureRegistry, type Feature, type FeatureContext, type Language } from "../src/features/registry.ts";

const BASE: FeatureContext = { inGame: true, playing: true, onFoot: true, season: "winter", x: 0, z: 0, now: 0 };

function setup(patch: Partial<FeatureContext> = {}, language: Language = "en") {
  const state = { ctx: { ...BASE, ...patch }, language };
  const registry = new FeatureRegistry({ context: () => state.ctx, language: () => state.language });
  return { registry, state };
}

/** A feature that records what happened to it. */
function fake(id: string, patch: Partial<Feature> = {}): Feature & { log: string[]; on: boolean } {
  const f: Feature & { log: string[]; on: boolean } = {
    id,
    title: { en: id.toUpperCase(), fr: `${id}-fr` },
    log: [] as string[],
    on: false,
    isActive: (): boolean => f.on,
    start: () => { f.log.push("start"); f.on = true; },
    stop: () => { f.log.push("stop"); f.on = false; },
    ...patch,
  };
  return f;
}

describe("FEAT-220 registry", () => {
  it("registers features and refuses a duplicate or odd id", () => {
    const { registry } = setup();
    registry.register(fake("sled"));
    expect(registry.get("sled")?.id).toBe("sled");
    expect(() => registry.register(fake("sled"))).toThrow(/already/);
    expect(() => registry.register(fake("Bad Id"))).toThrow(/bad feature id/);
    expect(registry.all()).toHaveLength(1);
  });

  it("filters by season, on foot, place and the feature's own check", () => {
    const { registry, state } = setup();
    const winter = registry.register(fake("a", { where: { season: ["winter"] } }));
    const foot = registry.register(fake("b", { where: { onFoot: true } }));
    const near = registry.register(fake("c", { where: { near: (ctx) => ctx.x > 10 } }));
    const own = registry.register(fake("d", { available: () => false }));
    expect(registry.listed().map((f) => f.id)).toEqual(["a", "b"]);
    state.ctx = { ...BASE, season: "summer", onFoot: false, x: 20 };
    expect(registry.isAvailable(winter)).toBe(false);
    expect(registry.isAvailable(foot)).toBe(false);
    expect(registry.isAvailable(near)).toBe(true);
    expect(registry.isAvailable(own)).toBe(false);
    expect(registry.listed().map((f) => f.id)).toEqual(["c"]);
  });

  it("offers nothing while a panel is open, but keeps running features listed so they can stop", () => {
    const { registry, state } = setup();
    const game = registry.register(fake("game"));
    state.ctx = { ...BASE, playing: false };
    expect(registry.listed()).toEqual([]);
    game.on = true;
    expect(registry.listed().map((f) => f.id)).toEqual(["game"]);
  });

  it("hides unlisted features from the menu", () => {
    const { registry } = setup();
    registry.register(fake("menu", { unlisted: true }));
    expect(registry.listed()).toEqual([]);
  });

  it("toggles: starts when available, stops when running, refuses when unavailable", () => {
    const { registry, state } = setup();
    const f = registry.register(fake("sled", { where: { season: ["winter"] } }));
    expect(registry.toggle("sled")).toBe(true);
    expect(f.log).toEqual(["start"]);
    expect(registry.toggle("sled")).toBe(true);
    expect(f.log).toEqual(["start", "stop"]);
    state.ctx = { ...BASE, season: "summer" };
    expect(registry.toggle("sled")).toBe(false);
    expect(registry.toggle("nothing")).toBe(false);
    expect(f.log).toEqual(["start", "stop"]);
  });

  it("uses press for a key that is not a plain toggle", () => {
    const { registry } = setup();
    let presses = 0;
    const f = registry.register(fake("snow", { press: () => { presses += 1; } }));
    registry.toggle("snow");
    registry.toggle("snow");
    expect(presses).toBe(2);
    expect(f.log).toEqual([]);
  });

  it("the context action picks the highest priority available feature", () => {
    const { registry } = setup();
    const low = registry.register(fake("sled", { contextPriority: 10 }));
    const high = registry.register(fake("bike", { contextPriority: 20 }));
    const never = registry.register(fake("panel"));
    expect(registry.contextTarget()?.feature).toBe(high);
    expect(registry.contextAction()).toBe(true);
    expect(high.log).toEqual(["start"]);
    expect(low.log).toEqual([]);
    expect(never.log).toEqual([]);
  });

  it("the context action stops a running contextual feature before starting another", () => {
    const { registry } = setup();
    const bike = registry.register(fake("bike", { contextPriority: 20 }));
    const sled = registry.register(fake("sled", { contextPriority: 10 }));
    sled.on = true;
    expect(registry.contextTarget()).toEqual({ feature: sled, stopping: true });
    registry.contextAction();
    expect(sled.log).toEqual(["stop"]);
    expect(bike.log).toEqual([]);
    registry.contextAction();
    expect(bike.log).toEqual(["start"]);
  });

  it("the context action does nothing when nothing is available or the game is not playing", () => {
    const { registry, state } = setup();
    const f = registry.register(fake("bike", { contextPriority: 1, available: () => false }));
    expect(registry.contextAction()).toBe(false);
    f.available = () => true;
    state.ctx = { ...BASE, playing: false };
    expect(registry.contextAction()).toBe(false);
    expect(f.log).toEqual([]);
  });

  it("blocks only while an active feature declares it", () => {
    const { registry } = setup();
    const panel = registry.register(fake("passport", { blocksMovement: true }));
    registry.register(fake("sled"));
    expect(registry.blocking()).toBe(false);
    panel.on = true;
    expect(registry.blocking()).toBe(true);
  });

  it("prompts: running features first, then available ones by priority, in the current language", () => {
    const { registry, state } = setup();
    registry.register(fake("sled", { contextPriority: 10, prompt: () => ({ en: "L sit", fr: "L asseoir" }) }));
    registry.register(fake("bike", { contextPriority: 20, prompt: () => "E Ride", available: () => true }));
    registry.register(fake("quiet", { prompt: () => null }));
    expect(registry.prompt()).toBe("E Ride");
    const snow = registry.register(fake("snow", { prompt: () => ({ en: "Throw", fr: "Lancer" }) }));
    snow.on = true;
    expect(registry.prompt()).toBe("Throw");
    state.language = "fr";
    expect(registry.prompt()).toBe("Lancer");
    snow.on = false;
    state.ctx = { ...BASE, onFoot: true };
    expect(registry.prompt()).toBe("E Ride");
  });

  it("keeps a prompt up under a panel", () => {
    const { registry } = setup({ playing: false });
    registry.register(fake("bike", { prompt: () => "E Ride" }));
    expect(registry.prompt()).toBe("E Ride");
    const { registry: out } = setup({ inGame: false, playing: false });
    out.register(fake("bike", { prompt: () => "E Ride" }));
    expect(out.prompt()).toBeNull();
  });

  it("update runs each feature once with the context, then the listeners", () => {
    const { registry, state } = setup({ x: 3, z: 4, now: 99 });
    const seen: Array<[number, number, number, number]> = [];
    registry.register(fake("a", { update: (dt, ctx) => seen.push([dt, ctx.x, ctx.z, ctx.now]) }));
    registry.register(fake("b"));
    let after = 0;
    registry.onUpdate((ctx) => { after += ctx.now; });
    registry.update(0.016);
    expect(seen).toEqual([[0.016, 3, 4, 99]]);
    expect(after).toBe(99);
    state.ctx = { ...state.ctx, now: 100 };
    registry.update(0.016);
    expect(seen).toHaveLength(2);
  });
});

describe("primary action (left mouse hold and release)", () => {
  function withPrimary(id: string, log: string[], patch: Partial<Feature> = {}) {
    return fake(id, { primary: { down: () => log.push(`${id}:down`), up: () => log.push(`${id}:up`) }, ...patch });
  }

  it("sends down and up to the running feature that declares it", () => {
    const { registry } = setup();
    const log: string[] = [];
    const f = registry.register(withPrimary("tennis", log));
    expect(registry.primaryDown()).toBe(false);
    f.on = true;
    expect(registry.primaryDown()).toBe(true);
    expect(registry.primaryIsHeld()).toBe(true);
    registry.primaryUp();
    expect(log).toEqual(["tennis:down", "tennis:up"]);
    registry.primaryUp();
    expect(log).toHaveLength(2);
  });

  it("does nothing when no feature uses it, or when a feature without primary runs", () => {
    const { registry } = setup();
    registry.register(fake("sled")).on = true;
    expect(registry.primaryDown()).toBe(false);
    registry.primaryUp();
  });

  it("releases the feature that got the press even if it stopped meanwhile, and does not press twice", () => {
    const { registry } = setup();
    const log: string[] = [];
    const f = registry.register(withPrimary("a", log));
    f.on = true;
    registry.primaryDown();
    registry.primaryDown();
    f.on = false;
    registry.primaryUp();
    expect(log).toEqual(["a:down", "a:up"]);
  });

  it("releases at once when a panel opens under a held press", () => {
    const { registry, state } = setup();
    const log: string[] = [];
    registry.register(withPrimary("a", log)).on = true;
    registry.primaryDown();
    state.ctx = { ...state.ctx, playing: false };
    registry.update(0.016);
    expect(log).toEqual(["a:down", "a:up"]);
    expect(registry.primaryDown()).toBe(false);
  });

  it("offers a feature through `when` and prefers a running one", () => {
    const { registry } = setup();
    const log: string[] = [];
    registry.register(withPrimary("offered", log, { contextPriority: 50, primary: { when: () => true, down: () => log.push("offered:down"), up: () => log.push("offered:up") } }));
    const running = registry.register(withPrimary("running", log, { contextPriority: 1 }));
    expect(registry.primaryTarget()?.id).toBe("offered");
    running.on = true;
    expect(registry.primaryTarget()?.id).toBe("running");
  });
});
