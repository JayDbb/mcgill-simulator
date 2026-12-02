/** PERF-506: what waits for the whole campus is listed as loading in the quick menu and advertises no prompt. */
import { describe, expect, it } from "vitest";
import { menuEntries } from "../src/features/menuModel.ts";
import { FeatureRegistry, type Feature, type FeatureContext } from "../src/features/registry.ts";

const context: FeatureContext = { inGame: true, playing: true, onFoot: true, season: "winter", x: 0, z: 0, now: 0 };
const make = (id: string, prompt?: () => string): Feature =>
  ({ id, title: { en: id, fr: id }, start() {}, stop() {}, isActive: () => false, ...(prompt ? { prompt } : {}) });

describe("the quick menu while the campus is still being built", () => {
  it("lists a waiting feature as unavailable, and a free one as startable", () => {
    let built = false;
    const registry = new FeatureRegistry({ context: () => context, language: () => "en", worldBuilt: () => built });
    for (const id of ["flight", "photo", "sled"]) registry.register(make(id));
    const bindings = {} as Parameters<typeof menuEntries>[1];
    expect(menuEntries(registry, bindings).map((e) => [e.id, e.waiting === true])).toEqual([["sled", false], ["flight", true], ["photo", true]]);
    built = true;
    expect(menuEntries(registry, bindings).map((e) => [e.id, e.waiting === true])).toEqual([["flight", false], ["photo", false], ["sled", false]]);
  });

  it("advertises no prompt for a feature that waits", () => {
    let built = false;
    const registry = new FeatureRegistry({ context: () => context, language: () => "en", worldBuilt: () => built });
    registry.register(make("flight", () => "5 Fly"));
    expect(registry.prompt()).toBeNull();
    built = true;
    expect(registry.prompt()).toBe("5 Fly");
  });
});
