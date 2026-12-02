/** The look stack combined with the walk limit, quality settings and time-of-day lighting. */
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createPlayer, teleportPlayer } from "../src/player/controller.ts";
import { drawFrame } from "../src/render/frame.ts";
import { pixel } from "../src/render/layers/pixel.ts";
import { HAZE, sky, SUN, skyDirection } from "../src/render/layers/sky.ts";
import { applyLighting, LIGHTING } from "../src/render/lighting.ts";
import { createLook } from "../src/render/look.ts";
import type { LookContext } from "../src/render/layer.ts";
import { PALETTE } from "../src/render/tokens.ts";
import { loadHudPreferences } from "../src/ui/hud.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import { flatWorld, loadRealWorld } from "./helpers.ts";

afterEach(() => vi.unstubAllGlobals());

describe("prop collision over the walk limit", () => {
  it("forwards steep ground, so teleport still refuses it", () => {
    const world = flatWorld([], (x) => x * 2);
    const collision = new PropCollision(new FootprintCollision(world));
    expect(collision.steepUphill(10, 0)?.x).toBeCloseTo(1);
    const state = createPlayer(collision, 0, 0);
    expect(teleportPlayer(state, 10, 0, collision, world.bounds)).toBe(state);
  });

  it("agrees with the base on the real escarpment", async () => {
    const base = new FootprintCollision(await loadRealWorld());
    const collision = new PropCollision(base);
    let steep = 0;
    for (let x = -520; x <= -480; x++) {
      for (let z = 95; z <= 135; z++) {
        const expected = base.steepUphill(x, z);
        if (expected) steep++;
        expect(collision.steepUphill(x, z)).toEqual(expected);
      }
    }
    expect(steep).toBeGreaterThan(0);
  });
});

/** Just enough of a renderer and page for the pixel layer to size the canvas. */
function pixelHarness(search: string): { context: LookContext; ratio: () => number; drawn: unknown[] } {
  let ratio = 1;
  const drawn: unknown[] = [];
  vi.stubGlobal("window", { innerWidth: 800, innerHeight: 600, devicePixelRatio: 2 });
  vi.stubGlobal("location", { search });
  vi.stubGlobal("document", { querySelector: () => null });
  const renderer = {
    domElement: Object.assign(new EventTarget(), { style: {} }),
    info: { autoReset: true, reset: () => {} },
    getPixelRatio: () => ratio,
    setPixelRatio: (next: number) => { ratio = next; },
    setSize: () => {},
    setRenderTarget: () => {},
    render: (scene: unknown) => { drawn.push(scene); },
  };
  const context = { renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera() } as unknown as LookContext;
  return { context, ratio: () => ratio, drawn };
}

describe("pixel look beside the quality setting", () => {
  const post = (calls: string[]) => ({ enabled: () => true, render: () => { calls.push("post"); } });
  const info = { autoReset: true, reset: () => {} };

  it("draws through the pixel pass, not the quality composer, while the look is on", () => {
    const { context, drawn } = pixelHarness("?pixel=on");
    const look = createLook(context, [pixel]);
    look.resize(800, 600, 2);
    const calls: string[] = [];
    drawFrame(look, post(calls), info);
    expect(calls).toEqual([]);
    // The scene, then the upscale pass.
    expect(drawn).toHaveLength(2);
  });

  it("uses the quality composer and its pixel ratio while the look is off", () => {
    const { context, ratio } = pixelHarness("?pixel=off");
    const look = createLook(context, [pixel]);
    for (const quality of [2, 1.5, 1]) {
      look.resize(800, 600, quality);
      expect(ratio()).toBe(quality);
    }
    const calls: string[] = [];
    drawFrame(look, post(calls), info);
    expect(calls).toEqual(["post"]);
  });

  it("counts every composer pass, then restores per-render counting", () => {
    const { context } = pixelHarness("?pixel=off");
    const counting = { autoReset: true, resets: 0, reset() { this.resets++; } };
    let during: boolean | null = null;
    drawFrame(createLook(context, []), { enabled: () => true, render: () => { during = counting.autoReset; } }, counting);
    expect([during, counting.resets, counting.autoReset]).toEqual([false, 1, true]);
  });
});

describe("blue hour beside the time setting", () => {
  /** The scene as the game builds it: the sky layer, then the HUD's time preset. */
  async function skyScene() {
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight();
    sun.name = "sun";
    scene.add(sun);
    const renderer = { toneMapping: THREE.NoToneMapping, toneMappingExposure: 1 } as THREE.WebGLRenderer;
    const layer = await sky({ scene, renderer, world: flatWorld() } as unknown as LookContext);
    const dome = (scene.getObjectByName("sky") as THREE.Mesh).material as THREE.ShaderMaterial;
    const frame = () => layer.update!({ dt: 0.016, elapsed: 1, focus: { x: 0, y: 0, z: 0 } });
    const horizon = () => (dome.uniforms.uHaze!.value as THREE.Color).getHexString();
    const zenith = () => (dome.uniforms.uTop!.value as THREE.Color).getHexString();
    const fog = () => scene.fog as THREE.Fog;
    return { scene, sun, renderer, frame, horizon, zenith, fog };
  }

  it("starts at dusk and leaves the sky layer's haze, sun and colours alone", async () => {
    const { scene, sun, renderer, frame, horizon, zenith, fog } = await skyScene();
    expect(loadHudPreferences().time).toBe("dusk");
    applyLighting(scene, renderer, loadHudPreferences().time);
    frame();
    expect(fog().color.getHexString()).toBe(new THREE.Color(PALETTE.skyHorizon).getHexString());
    expect([fog().near, fog().far]).toEqual([HAZE.near, HAZE.far]);
    expect(horizon()).toBe(fog().color.getHexString());
    expect(zenith()).toBe(new THREE.Color(PALETTE.skyTop).getHexString());
    expect(sun.position.clone().normalize().distanceTo(skyDirection(SUN.bearing, SUN.lightElevation))).toBeLessThan(1e-6);
    // The pixel pass draws to a target, which Three.js never tone maps, so neither may dusk without it.
    expect(renderer.toneMapping).toBe(THREE.NoToneMapping);
  });

  it("keeps the sky's horizon on the fog colour when the time changes, and back", async () => {
    const { scene, renderer, frame, horizon, zenith, fog } = await skyScene();
    const dusk = [horizon(), zenith()];
    for (const time of ["day", "night"] as const) {
      applyLighting(scene, renderer, time);
      frame();
      expect(fog().color.getHexString()).toBe(new THREE.Color(LIGHTING[time].sky).getHexString());
      expect(horizon()).toBe(fog().color.getHexString());
      expect(zenith()).not.toBe(dusk[1]);
    }
    applyLighting(scene, renderer, "dusk");
    frame();
    expect([horizon(), zenith()]).toEqual(dusk);
  });
});
