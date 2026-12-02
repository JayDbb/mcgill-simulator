/** FEAT-225: the snowman rules, its persistence and controller, the tour rules and its stops on the real pack, no DOM. */
import { describe, expect, it } from "vitest";
import { FeatureRegistry, type FeatureContext } from "../src/features/registry.ts";
import { snowmanFeatures, tourFeatures } from "../src/winterfun/feature.ts";
import { Snowmen } from "../src/winterfun/snowman.ts";
import type { Tour } from "../src/winterfun/tour.ts";
import {
  accessoryPlacements, ACCESSORIES, ballSpheres, dressNext, MAX_SNOWMEN, meltStep, newSnowman, parseSnowmen, ROLL, rollGrowth,
  serializeSnowmen, settledRadius, stackBall, withSnowman, type Snowman,
} from "../src/winterfun/snowmanLogic.ts";
import { loadSnowmen, loadTour, saveSnowmen, saveTour, SNOWMEN_KEY, TOUR_KEY } from "../src/winterfun/store.ts";
import { winterEnglish, winterFrench } from "../src/winterfun/strings.ts";
import { arriveAt, freshTour, isComplete, nextStop, parseTour, serializeTour, startTour, TOUR_STOPS, tourPlaces } from "../src/winterfun/tourLogic.ts";
import { arrived } from "../src/ui/wayfinding/navigation.ts";
import { loadRealWorld } from "./helpers.ts";

function memory(): { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void; data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}

const built = (balls: number[], id = 1): Snowman => ({ ...newSnowman(id, 10, 2, 20, 0.5), balls });

describe("strings", () => {
  it("has the same keys in both languages and no stale start-new string", () => {
    expect(Object.keys(winterFrench).sort()).toEqual(Object.keys(winterEnglish).sort());
    expect(Object.keys(winterEnglish)).not.toContain("wfStartNew");
    expect(winterFrench.tourS3B).toContain("repère modelé à la main");
  });
});

describe("snowman rules", () => {
  it("grows a ball as it is rolled, up to a cap", () => {
    expect(rollGrowth(0.2, 5)).toBeCloseTo(0.2 + 5 * ROLL.perMetre);
    expect(rollGrowth(0.2, 1000)).toBe(ROLL.max);
    expect(rollGrowth(0.3, -4)).toBe(0.3);
  });

  it("stacks up to three balls, each smaller than the one below", () => {
    let s: Snowman | null = newSnowman(1, 0, 0, 0, 0);
    for (let i = 0; i < 3; i++) s = stackBall(s!, ROLL.max);
    expect(s!.balls).toHaveLength(3);
    expect(s!.balls[1]!).toBeLessThan(s!.balls[0]!);
    expect(s!.balls[2]!).toBeLessThan(s!.balls[1]!);
    expect(stackBall(s!, 0.3)).toBeNull();
  });

  it("clamps a rolled ball between a floor and the limit from the ball below", () => {
    const empty = newSnowman(1, 0, 0, 0, 0);
    expect(settledRadius(empty, 0.1)).toBe(ROLL.minFirst);
    expect(settledRadius(built([0.5]), 0.6)).toBeCloseTo(0.4);
    expect(settledRadius(built([0.5]), 0.01)).toBe(ROLL.minLater);
  });

  it("lays the balls out bottom to top, resting on the snow", () => {
    const spheres = ballSpheres(built([0.6, 0.45, 0.3]));
    expect(spheres[0]!.y).toBeGreaterThan(0.4);
    expect(spheres[0]!.y - spheres[0]!.r).toBeLessThanOrEqual(0);
    for (let i = 1; i < spheres.length; i++) {
      const gap = spheres[i]!.y - spheres[i - 1]!.y;
      expect(gap).toBeLessThan(spheres[i]!.r + spheres[i - 1]!.r);
      expect(gap).toBeGreaterThan(Math.abs(spheres[i]!.r - spheres[i - 1]!.r));
    }
  });

  it("dresses in palette order, needs a head, and clears once everything is on", () => {
    expect(dressNext(built([0.5]))).toBeNull();
    let s = built([0.5, 0.4]);
    const order: string[] = [];
    for (let i = 0; i < ACCESSORIES.length; i++) {
      const step = dressNext(s)!;
      order.push(step.added!);
      s = step.snowman;
    }
    expect(order).toEqual([...ACCESSORIES]);
    const cleared = dressNext(s)!;
    expect(cleared.added).toBeNull();
    expect(cleared.snowman.accessories).toEqual([]);
  });

  it("puts the buttons on the body and the rest on the head", () => {
    const s: Snowman = { ...built([0.6, 0.45, 0.3]), accessories: [...ACCESSORIES] };
    const spheres = ballSpheres(s);
    const by = Object.fromEntries(accessoryPlacements(s).map((p) => [p.kind, p]));
    expect(by.buttons!.y).toBe(spheres[1]!.y);
    for (const kind of ["carrot", "scarf", "hat"]) expect(by[kind]!.y).toBe(spheres[2]!.y);
  });

  it("keeps only a few snowmen, dropping the oldest", () => {
    let list: Snowman[] = [];
    for (let id = 1; id <= MAX_SNOWMEN + 2; id++) list = withSnowman(list, built([0.5], id));
    expect(list.map((s) => s.id)).toEqual(Array.from({ length: MAX_SNOWMEN }, (_, i) => i + 3));
    list = withSnowman(list, { ...built([0.5, 0.4], 5) });
    expect(list).toHaveLength(MAX_SNOWMEN);
    expect(list.find((s) => s.id === 5)!.balls).toHaveLength(2);
  });

  it("melts away outside winter and comes back, at once with reduced motion", () => {
    let f = 1;
    for (let i = 0; i < 20; i++) f = meltStep(f, false, 0.25, false);
    expect(f).toBe(0);
    for (let i = 0; i < 20; i++) f = meltStep(f, true, 0.25, false);
    expect(f).toBe(1);
    expect(meltStep(1, false, 0.016, true)).toBe(0);
  });
});

describe("snowman persistence", () => {
  it("round-trips through text and storage", () => {
    const list = [{ ...built([0.6, 0.45, 0.3]), accessories: ["carrot", "hat"] as Snowman["accessories"] }];
    expect(parseSnowmen(serializeSnowmen(list))).toEqual(list);
    const storage = memory();
    expect(saveSnowmen(list, () => storage)).toBe(true);
    expect(storage.data.has(SNOWMEN_KEY)).toBe(true);
    expect(loadSnowmen(() => storage)).toEqual(list);
  });

  it("drops corrupt, foreign and oversized data instead of throwing", () => {
    expect(parseSnowmen(null)).toEqual([]);
    expect(parseSnowmen("{not json")).toEqual([]);
    expect(parseSnowmen(JSON.stringify({ v: 2, snowmen: [] }))).toEqual([]);
    expect(parseSnowmen(JSON.stringify({ v: 1, snowmen: [{ id: 1, x: 0, y: 0, z: 0, yaw: 0, balls: [0.5, 9], accessories: [] }] }))).toEqual([]);
    expect(parseSnowmen(JSON.stringify({ v: 1, snowmen: [{ id: 1, x: 0, y: 0, z: 0, yaw: 0, balls: [0.5], accessories: ["hat", "bomb"] }] }))[0]!.accessories).toEqual([]);
    const many = Array.from({ length: 20 }, (_, i) => ({ ...built([0.5, 0.4], i + 1), accessories: ["hat", "bomb"] }));
    const parsed = parseSnowmen(JSON.stringify({ v: 1, snowmen: many }));
    expect(parsed).toHaveLength(MAX_SNOWMEN);
    expect(parsed[0]!.accessories).toEqual(["hat"]);
  });

  it("keeps one snowman per id, the first", () => {
    const a = built([0.5, 0.4], 3);
    const b = { ...built([0.6], 3), x: 99 };
    const parsed = parseSnowmen(JSON.stringify({ v: 1, snowmen: [a, b, built([0.5], 4)] }));
    expect(parsed.map((s) => s.id)).toEqual([3, 4]);
    expect(parsed[0]!.x).toBe(a.x);
  });

  it("survives storage that throws or is missing", () => {
    const broken = (): never => { throw new Error("blocked"); };
    expect(loadSnowmen(broken)).toEqual([]);
    expect(saveSnowmen([], broken)).toBe(false);
    expect(saveSnowmen([], () => null)).toBe(false);
    expect(loadTour(broken)).toEqual(freshTour());
    expect(saveTour(freshTour(), broken)).toBe(false);
  });
});

describe("snowman controller and features", () => {
  function setup(season: FeatureContext["season"] = "winter") {
    const storage = memory();
    const pos = { x: 0, y: 1, z: 0 };
    const snowmen = new Snowmen({
      player: () => pos,
      groundAt: () => 1,
      keys: () => ({ interact: "E", menu: "Z" }),
      reducedMotion: () => false,
      storage: () => storage,
    });
    const registry = new FeatureRegistry({ language: () => "en", context: () => ctx });
    let ctx: FeatureContext = { inGame: true, playing: true, onFoot: true, season, x: 0, z: 0, now: 0 };
    for (const feature of snowmanFeatures(snowmen)) registry.register(feature);
    const frame = (dx = 0, dz = 0, dt = 0.016): void => {
      pos.x += dx;
      pos.z += dz;
      ctx = { ...ctx, x: pos.x, z: pos.z, now: ctx.now + dt * 1000 };
      registry.update(dt);
    };
    return { snowmen, registry, storage, pos, frame, season: (s: FeatureContext["season"]) => { ctx = { ...ctx, season: s }; } };
  }

  it("idle, the snowman claims no key and no bar slot; rolling or beside an unfinished one it claims E", () => {
    const { snowmen, registry, frame } = setup();
    frame();
    expect(registry.contextTarget()).toBeNull();
    expect(registry.get("snowman")!.bar).toBeUndefined();
    expect(registry.get("snowman")!.contextPriority).toBeUndefined();
    expect(registry.get("snowman-context")!.unlisted).toBe(true);
    registry.get("snowman")!.start();
    expect(registry.contextTarget()?.feature.id).toBe("snowman-context");
    snowmen.reset();
    expect(registry.contextTarget()).toBeNull();
  });

  it("rolls by walking, stacks three balls, dresses and saves", () => {
    const { snowmen, registry, storage, frame } = setup();
    frame();
    // Idle, the key is not the snowman's: it starts from the menu entry.
    expect(registry.contextAction()).toBe(false);
    registry.get("snowman")!.start();
    expect(snowmen.rolling()).toBeCloseTo(ROLL.start);
    for (let i = 0; i < 10; i++) frame(0, -1);
    expect(snowmen.rolling()!).toBeGreaterThan(0.7 - 1e-9);
    expect(registry.prompt()).toMatch(/Rolling snow/);
    // The key sets it down (the running feature is stopped by the key).
    expect(registry.contextAction()).toBe(true);
    expect(snowmen.rolling()).toBeNull();
    expect(snowmen.snowmen()).toHaveLength(1);
    expect(snowmen.snowmen()[0]!.balls).toHaveLength(1);
    expect(snowmen.snowmen()[0]!.z).toBeLessThan(-10);
    for (let n = 2; n <= 3; n++) {
      // Walk back beside it: next to an unfinished snowman the key rolls again.
      expect(registry.contextAction()).toBe(true);
      for (let i = 0; i < 4; i++) frame(0, 0.2);
      expect(registry.contextAction()).toBe(true);
      expect(snowmen.snowmen()).toHaveLength(1);
      expect(snowmen.snowmen()[0]!.balls).toHaveLength(n);
    }
    expect(snowmen.snowmen()[0]!.balls[0]!).toBeGreaterThan(snowmen.snowmen()[0]!.balls[2]!);
    // Dress needs a snowman within reach.
    snowmen.reset();
    expect(registry.get("snowman-dress")).toBeDefined();
    const saved = JSON.parse(storage.data.get(SNOWMEN_KEY)!) as { snowmen: Snowman[] };
    expect(saved.snowmen[0]!.balls).toHaveLength(3);
  });

  it("offers dress and knock down only near a snowman, and only on foot in winter", () => {
    const { snowmen, registry, pos, frame, season } = setup();
    frame();
    const listed = (): string[] => registry.listed().map((f) => f.id);
    expect(listed()).toEqual(["snowman"]);
    registry.toggle("snowman");
    frame(0, -2);
    registry.toggle("snowman");
    // Standing beside the new snowman now.
    pos.x = snowmen.snowmen()[0]!.x;
    pos.z = snowmen.snowmen()[0]!.z + 1.5;
    frame(0, 0, 4);
    expect(listed()).toEqual(["snowman", "snowman-dress", "snowman-knock"]);
    expect(registry.prompt()).toMatch(/roll another ball/);
    registry.toggle("snowman-dress");
    expect(snowmen.snowmen()[0]!.accessories).toEqual([]);
    expect(registry.prompt()).toMatch(/at least two balls/);
    registry.toggle("snowman-knock");
    expect(snowmen.snowmen()).toHaveLength(0);
    season("summer");
    frame();
    expect(listed()).toEqual([]);
  });

  it("melts in other seasons and keeps the snowmen for next winter", () => {
    const { snowmen, registry, frame, season } = setup();
    frame();
    registry.toggle("snowman");
    frame(0, -2);
    registry.toggle("snowman");
    for (let i = 0; i < 100; i++) frame();
    expect(snowmen.meltFactor()).toBe(1);
    season("autumn");
    for (let i = 0; i < 300; i++) frame();
    expect(snowmen.meltFactor()).toBe(0);
    expect(snowmen.snowmen()).toHaveLength(1);
    season("winter");
    for (let i = 0; i < 100; i++) frame();
    expect(snowmen.meltFactor()).toBe(1);
  });

  it("keeps a snowman across a reload", () => {
    const first = setup();
    first.frame();
    first.registry.toggle("snowman");
    first.frame(0, -2);
    first.registry.toggle("snowman");
    const again = new Snowmen({ player: () => first.pos, groundAt: () => 0, keys: () => ({ interact: "E", menu: "Z" }), reducedMotion: () => false, storage: () => first.storage });
    expect(again.snowmen()).toEqual(first.snowmen.snowmen());
  });
});

describe("FEAT-225 follow-up: twelve snowmen, twelve stops", () => {
  it("keeps twelve and still reads a save from when the cap was five", () => {
    expect(MAX_SNOWMEN).toBe(12);
    const old = serializeSnowmen([1, 2, 3, 4, 5].map((id) => built([0.5, 0.4], id)));
    expect(parseSnowmen(old)).toHaveLength(5);
    const many = Array.from({ length: 20 }, (_, i) => built([0.5], i + 1));
    expect(parseSnowmen(serializeSnowmen(many)).map((x) => x.id)).toEqual(many.slice(8).map((x) => x.id));
  });

  it("has a title and text in both languages for every stop, never empty", () => {
    for (const stop of TOUR_STOPS) {
      for (const table of [winterEnglish, winterFrench]) {
        expect(table[stop.title].trim().length, stop.id).toBeGreaterThan(2);
        expect(table[stop.text].trim().length, stop.id).toBeGreaterThan(40);
      }
      expect(winterFrench[stop.text], stop.id).not.toBe(winterEnglish[stop.text]);
    }
  });

  it("walks between stops of under a kilometre each", async () => {
    const world = await loadRealWorld();
    const places = tourPlaces(world);
    expect(places).toHaveLength(TOUR_STOPS.length);
    places.slice(1).forEach((p, i) => expect(Math.hypot(p.x - places[i]!.x, p.z - places[i]!.z), p.stop.id).toBeLessThan(1000));
  }, 60_000);
});

describe("campus tour rules", () => {
  it("has about eight stops with ids and strings in both languages", () => {
    expect(TOUR_STOPS).toHaveLength(12);
    expect(new Set(TOUR_STOPS.map((s) => s.id)).size).toBe(12);
    for (const stop of TOUR_STOPS) {
      for (const key of [stop.title, stop.text]) {
        expect(winterEnglish[key].length).toBeGreaterThan(3);
        expect(winterFrench[key].length).toBeGreaterThan(3);
      }
      expect(winterEnglish[stop.text].length).toBeLessThan(330);
      expect(winterFrench[stop.text].length).toBeLessThan(400);
    }
  });

  it("goes in order and ignores a stop that is not next", () => {
    let p = freshTour();
    expect(nextStop(p)!.id).toBe(TOUR_STOPS[0]!.id);
    expect(arriveAt(p, TOUR_STOPS[3]!.id)).toBe(p);
    for (const stop of TOUR_STOPS) p = arriveAt(p, stop.id);
    expect(isComplete(p)).toBe(true);
    expect(nextStop(p)).toBeNull();
    expect(arriveAt(p, TOUR_STOPS[0]!.id)).toBe(p);
    expect(startTour(freshTour()).started).toBe(true);
  });

  it("round-trips progress and never skips ahead on odd data", () => {
    let p = startTour(freshTour());
    p = arriveAt(arriveAt(p, TOUR_STOPS[0]!.id), TOUR_STOPS[1]!.id);
    expect(parseTour(serializeTour(p))).toEqual(p);
    const storage = memory();
    expect(saveTour(p, () => storage)).toBe(true);
    expect(storage.data.has(TOUR_KEY)).toBe(true);
    expect(loadTour(() => storage)).toEqual(p);
    expect(parseTour(JSON.stringify({ v: 1, visited: [TOUR_STOPS[2]!.id], started: true })).visited).toEqual([]);
    expect(parseTour(JSON.stringify({ v: 1, visited: [TOUR_STOPS[0]!.id, "x", TOUR_STOPS[1]!.id] })).visited).toEqual([TOUR_STOPS[0]!.id]);
    expect(parseTour("garbage")).toEqual(freshTour());
    expect(parseTour(JSON.stringify({ v: 9, visited: [] }))).toEqual(freshTour());
  });
});

describe("tour progress against the stops that resolve", () => {
  it("validates stored progress against the stops it is given, not all stops", () => {
    const resolved = [TOUR_STOPS[0]!, TOUR_STOPS[2]!];
    const raw = JSON.stringify({ v: 1, visited: [TOUR_STOPS[0]!.id, TOUR_STOPS[2]!.id], started: true });
    expect(parseTour(raw, resolved).visited).toEqual([TOUR_STOPS[0]!.id, TOUR_STOPS[2]!.id]);
    expect(parseTour(raw).visited).toEqual([TOUR_STOPS[0]!.id]);
    const storage = memory();
    storage.setItem(TOUR_KEY, raw);
    expect(loadTour(() => storage, resolved).visited).toHaveLength(2);
  });
});

describe("the tour is off until activated", () => {
  let on = false;
  let card = false;
  const fakeTour = {
    isOpen: () => card,
    isActive: () => on,
    activate: () => { on = true; },
    deactivate: () => { on = false; card = false; },
  } as unknown as Tour;
  const ctx = { inGame: true, playing: true, onFoot: true, season: "winter" as const, x: 0, z: 0, now: 0 };
  it("registers one feature with no prompt, no context claim and no bar slot", () => {
    const features = tourFeatures(fakeTour);
    expect(features).toHaveLength(1);
    const [feature] = features;
    expect(feature!.contextPriority).toBeUndefined();
    expect(feature!.prompt).toBeUndefined();
    expect(feature!.bar).toBeUndefined();
    expect(feature!.isActive()).toBe(false);
  });
  it("idle: no prompt, no context claim, no key action, no movement block", () => {
    on = false;
    const registry = new FeatureRegistry({ language: () => "en", context: () => ctx });
    const [feature] = tourFeatures(fakeTour);
    registry.register(feature!);
    expect(registry.prompt()).toBeNull();
    expect(registry.contextTarget()).toBeNull();
    expect(registry.contextAction()).toBe(false);
    expect(feature!.action).toBeUndefined();
    expect(registry.blocking()).toBe(false);
  });
  it("the Tour button (the quick menu entry) toggles it on and off; only an open card blocks movement", () => {
    on = false;
    card = false;
    const registry = new FeatureRegistry({ language: () => "en", context: () => ctx });
    const [feature] = tourFeatures(fakeTour);
    registry.register(feature!);
    expect(registry.toggle("campus-tour")).toBe(true);
    expect(on).toBe(true);
    expect(feature!.isActive()).toBe(true);
    expect(registry.contextTarget()).toBeNull();
    expect(registry.blocking()).toBe(false);
    card = true;
    expect(registry.blocking()).toBe(true);
    card = false;
    expect(registry.toggle("campus-tour")).toBe(true);
    expect(on).toBe(false);
    expect(feature!.isActive()).toBe(false);
  });
  it("the button exists once, labelled in both languages, and the exit text differs", async () => {
    const { readFileSync } = await import("node:fs");
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    expect(html.indexOf('id="map-open"')).toBeLessThan(html.indexOf('id="tour-toggle"'));
    expect(html.indexOf('id="tour-toggle"')).toBeLessThan(html.indexOf('id="settings-open"'));
    expect(winterEnglish.tourButton).toBe("Tour");
    expect(winterEnglish.tourButtonLabel).toBe("Activate campus tour");
    expect(winterFrench.tourButtonLabel).not.toBe(winterEnglish.tourButtonLabel);
    expect(winterEnglish.tourExit).toBe("Exit tour");
    expect(winterFrench.tourExit).not.toBe(winterEnglish.tourExit);
  });
});

describe("campus tour stops on the real pack", () => {
  it("resolves every stop to a footprint you can arrive at", async () => {
    const world = await loadRealWorld();
    const places = tourPlaces(world);
    expect(places.map((p) => p.stop.id)).toEqual(TOUR_STOPS.map((s) => s.id));
    for (const place of places) {
      expect(arrived(place, place.x, place.z), place.stop.id).toBe(true);
      expect(arrived(place, place.x + 5000, place.z), place.stop.id).toBe(false);
    }
  }, 60_000);
});

describe("the title link 'Take the campus tour'", () => {
  it("sits after Enter Campus, in both languages, and and starts nothing by itself", async () => {
    const { readFileSync } = await import("node:fs");
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    expect(html.indexOf('id="play"')).toBeLessThan(html.indexOf('id="title-tour"'));
    expect(winterEnglish.titleTour).toBe("Take the campus tour");
    expect(winterFrench.titleTour.length).toBeGreaterThan(0);
    // The link only enters the campus (main.ts nudges the Tour button); Tour.activate() is what starts at the first stop.
    const started = startTour(freshTour());
    expect(started.started).toBe(true);
    expect(nextStop(started)?.id).toBe(TOUR_STOPS[0]!.id);
    expect(started.visited).toEqual([]);
  });
});
