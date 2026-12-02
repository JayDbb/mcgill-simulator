/** FEAT-227: the first-person hand: state mapping, growth, pose, layer order, the pixel pass and allocation. */
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SNOWBALL } from "../src/activities/snowball.ts";
import type { Layer, LayerFactory, LookContext } from "../src/render/layer.ts";
import { pixel } from "../src/render/layers/pixel.ts";
import { createLook } from "../src/render/look.ts";
import { LAYERS } from "../src/render/registry.ts";
import { createHandPose, reach, solveHand, BALL_RADIUS, MAX_CRUMBS } from "../src/render/viewmodel/pose.ts";
import {
  ballGrowth, createViewmodelState, fromPoles, fromRacket, fromSnowball, holdsBall, releasePhase, THROW_RELEASE, THROW_SECONDS,
} from "../src/render/viewmodel/state.ts";
import { viewmodel } from "../src/render/viewmodel/viewmodel.ts";

afterEach(() => vi.unstubAllGlobals());

describe("hand state from the snowball", () => {
  const out = createViewmodelState();
  it("is an empty relaxed hand with nothing packed", () => {
    expect(fromSnowball({ hand: "empty", packed: 0, swing: null }, out)).toMatchObject({ item: "snow", hand: "empty", pack: 0, swing: 0 });
  });
  it("packs over the pack time and stays full while the ball is held", () => {
    expect(fromSnowball({ hand: "packing", packed: SNOWBALL.packSeconds / 2, swing: null }, out).pack).toBeCloseTo(0.5);
    expect(fromSnowball({ hand: "packing", packed: 99, swing: null }, out).pack).toBe(1);
    expect(fromSnowball({ hand: "ready", packed: 99, swing: null }, out)).toMatchObject({ hand: "ready", pack: 1, swing: 0 });
  });
  it("maps the throw's age onto 0..1 and fires the release at the end of the wind-up", () => {
    const at = (age: number) => fromSnowball({ hand: "throwing", packed: 1, swing: { age } }, out).swing;
    expect(at(0)).toBe(0);
    expect(at(SNOWBALL.windupSeconds)).toBeCloseTo(THROW_RELEASE);
    expect(at(THROW_SECONDS)).toBe(1);
    expect(at(THROW_SECONDS * 3)).toBe(1);
    expect(THROW_RELEASE).toBeCloseTo(SNOWBALL.windupSeconds / (SNOWBALL.windupSeconds + SNOWBALL.followSeconds));
  });
  it("keeps the arm swinging after the ball has gone (hand empty, swing on)", () => {
    const state = fromSnowball({ hand: "empty", packed: 0, swing: { age: 0.3 } }, out);
    expect(state.hand).toBe("empty");
    expect(state.swing).toBeGreaterThan(THROW_RELEASE);
    expect(holdsBall(state)).toBe(false);
  });
  it("holds a ball only for snow in a non-empty hand", () => {
    expect(holdsBall({ item: "snow", hand: "ready", pack: 1, swing: 0 })).toBe(true);
    expect(holdsBall({ item: "racket", hand: "ready", pack: 1, swing: 0 })).toBe(false);
  });
  it("drives the racket and the poles through the same state", () => {
    expect(fromRacket({ progress: -0.4, follow: false }, out)).toMatchObject({ item: "racket", hand: "packing", pack: 0.5 });
    const contact = fromRacket({ progress: 1, follow: false }, out).swing;
    expect(contact).toBeCloseTo(releasePhase("racket"));
    expect(fromRacket({ progress: 1, follow: true }, out).swing).toBeCloseTo(0.5);
    expect(fromRacket({ progress: 0.2, follow: true }, out).swing).toBeGreaterThan(0.85);
    expect(fromRacket(undefined, out).hand).toBe("empty");
    expect(fromPoles(3.25, out)).toMatchObject({ item: "poles", swing: 0.25 });
  });
});

describe("growth curve", () => {
  it("rises from nothing to the full ball without ever shrinking, quickly at first", () => {
    expect(ballGrowth(0)).toBe(0);
    expect(ballGrowth(1)).toBe(1);
    expect(ballGrowth(-1)).toBe(0);
    expect(ballGrowth(4)).toBe(1);
    let last = -1;
    for (let i = 0; i <= 100; i++) {
      const v = ballGrowth(i / 100);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
    expect(ballGrowth(0.3)).toBeGreaterThan(0.5);
  });
  it("sizes the drawn ball from it: growing while packing, full when ready, none when empty", () => {
    const pose = createHandPose();
    const clock = { time: 1, speed: 0, reducedMotion: true };
    let last = 0;
    for (let i = 0; i <= 10; i++) {
      solveHand({ item: "snow", hand: "packing", pack: i / 10, swing: 0 }, clock, pose);
      expect(pose.ball).toBeGreaterThan(last);
      last = pose.ball;
    }
    expect(pose.ball).toBeCloseTo(BALL_RADIUS);
    solveHand({ item: "snow", hand: "ready", pack: 1, swing: 0 }, clock, pose);
    expect(pose.ball).toBeCloseTo(BALL_RADIUS);
    solveHand({ item: "snow", hand: "empty", pack: 0, swing: 0 }, clock, pose);
    expect(pose.ball).toBe(0);
  });
  it("cups both hands and breaks off crumbs only while packing", () => {
    const pose = createHandPose();
    solveHand({ item: "snow", hand: "packing", pack: 0.5, swing: 0 }, { time: 2, speed: 0, reducedMotion: false }, pose);
    expect(pose.leftShown).toBe(1);
    expect(pose.crumbs).toBe(MAX_CRUMBS);
    solveHand({ item: "snow", hand: "ready", pack: 1, swing: 0 }, { time: 2, speed: 0, reducedMotion: false }, pose);
    expect(pose.leftShown).toBe(0);
    expect(pose.crumbs).toBe(0);
  });
});

describe("throw and sway", () => {
  it("draws back, reaches full extension exactly at the release, then returns home", () => {
    const r = THROW_RELEASE;
    expect(reach(0, r)).toBe(0);
    expect(reach(r * 0.4, r)).toBeCloseTo(-1, 5);
    expect(reach(r, r)).toBeCloseTo(1, 5);
    expect(reach(1, r)).toBeCloseTo(0, 5);
    let jump = 0;
    let last = reach(0, r);
    for (let i = 1; i <= 1000; i++) {
      const v = reach(i / 1000, r);
      jump = Math.max(jump, Math.abs(v - last));
      last = v;
    }
    expect(jump).toBeLessThan(0.05);
  });
  it("has no idle sway or walk bob with reduced motion, and has both otherwise", () => {
    const state = createViewmodelState();
    const a = createHandPose();
    const b = createHandPose();
    solveHand(state, { time: 1, speed: 1, reducedMotion: true }, a);
    solveHand(state, { time: 2.3, speed: 1, reducedMotion: true }, b);
    expect(a.right).toEqual(b.right);
    solveHand(state, { time: 1, speed: 1, reducedMotion: false }, a);
    solveHand(state, { time: 2.3, speed: 1, reducedMotion: false }, b);
    expect(a.right).not.toEqual(b.right);
    // The bob is tied to speed: standing still moves much less than walking.
    const still = createHandPose();
    let walk = -Infinity;
    let stand = -Infinity;
    for (let i = 0; i < 200; i++) {
      solveHand(state, { time: i * 0.05, speed: 1, reducedMotion: false }, a);
      solveHand(state, { time: i * 0.05, speed: 0, reducedMotion: false }, still);
      walk = Math.max(walk, a.right.y);
      stand = Math.max(stand, still.right.y);
    }
    expect(walk - stand).toBeGreaterThan(0.008);
  });
});

describe("layer registration and the pixel pass", () => {
  it("registers the view model before the pixel pass, which stays last and alone draws", () => {
    expect(LAYERS[LAYERS.length - 1]).toBe(pixel);
    expect(LAYERS.indexOf(viewmodel)).toBeGreaterThan(-1);
    expect(LAYERS.indexOf(viewmodel)).toBeLessThan(LAYERS.indexOf(pixel));
  });
  it("gives the view model an overlay and no render of its own", () => {
    const layer = viewmodel(contextWithLights());
    expect(layer.overlay).toBeTypeOf("function");
    expect(layer.render).toBeUndefined();
  });
  it("passes the layers' overlays to the one layer that draws", () => {
    const order: string[] = [];
    const drawer: LayerFactory = () => ({ render: (overlay) => { order.push("world"); overlay?.(); order.push("end"); } });
    const hand: LayerFactory = () => ({ overlay: () => void order.push("hand") });
    const look = createLook({} as LookContext, [drawer, hand]);
    look.render();
    expect(order).toEqual(["world", "hand", "end"]);
  });
  it("draws the overlay into the pixel target, after the world and before the upscale", () => {
    vi.stubGlobal("location", { search: "?pixel=on" });
    vi.stubGlobal("window", { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 });
    vi.stubGlobal("document", { querySelector: () => null });
    const events: string[] = [];
    const renderer = {
      domElement: Object.assign(new EventTarget(), { style: {} }),
      getPixelRatio: () => 1,
      setPixelRatio: () => undefined,
      setSize: () => undefined,
      setRenderTarget: (target: unknown) => void events.push(target ? "target" : "screen"),
      render: () => void events.push("draw"),
      info: { autoReset: true, reset: () => undefined },
    };
    const layer: Layer = pixel({ renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera() } as unknown as LookContext);
    layer.render!(() => void events.push("overlay"));
    expect(events).toEqual(["target", "draw", "overlay", "screen", "draw"]);
  });
});

function contextWithLights(): LookContext {
  const scene = new THREE.Scene();
  const hemisphere = new THREE.HemisphereLight("#ffffff", "#444444", 1.2);
  hemisphere.name = "hemisphere";
  const sun = new THREE.DirectionalLight("#fff2dc", 1.8);
  sun.name = "sun";
  sun.position.set(-0.6, 1, 0.5);
  scene.add(hemisphere, sun);
  const renderer = { info: { autoReset: true }, autoClear: true, clearDepth: () => undefined, render: () => undefined };
  return { renderer, scene, camera: new THREE.PerspectiveCamera(55, 16 / 9) } as unknown as LookContext;
}
