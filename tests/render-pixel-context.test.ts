/** FEAT-101.8: after a lost WebGL context the pixel pass must not dispose objects of the dead context. */
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pixel } from "../src/render/layers/pixel.ts";
import { qualityProfile } from "../src/ui/displaySettings.ts";
import type { LookContext } from "../src/render/layer.ts";

afterEach(() => vi.unstubAllGlobals());

describe("pixel pass after a lost context", () => {
  it("draws into a new target and never disposes the old one (its GPU objects are gone)", () => {
    vi.stubGlobal("location", { search: "?pixel=on" });
    vi.stubGlobal("window", { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 });
    vi.stubGlobal("document", { querySelector: () => null });
    const canvas = Object.assign(new EventTarget(), { style: {} });
    const drawnInto: (THREE.WebGLRenderTarget | null)[] = [];
    const renderer = {
      domElement: canvas,
      getPixelRatio: () => 1,
      setPixelRatio: () => undefined,
      setSize: () => undefined,
      setRenderTarget: (target: THREE.WebGLRenderTarget | null) => void drawnInto.push(target),
      render: () => undefined,
      info: { autoReset: true, reset: () => undefined },
    };
    const layer = pixel({ renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera() } as unknown as LookContext);
    const disposed: unknown[] = [];
    vi.spyOn(THREE.WebGLRenderTarget.prototype, "dispose").mockImplementation(function (this: unknown) {
      disposed.push(this);
    });
    layer.render!();
    const before = drawnInto.find((target) => target)!;

    canvas.dispatchEvent(new Event("webglcontextrestored"));
    // The game then drops to Low, which changes the sample count and the line count.
    layer.setQuality!(qualityProfile("low"));
    drawnInto.length = 0;
    layer.render!();
    const after = drawnInto.find((target) => target)!;

    expect(after).not.toBe(before);
    expect(disposed).not.toContain(before);
    expect(after.samples).toBe(qualityProfile("low").samples);
  });
});

describe("pixel pass sizing (PERF-101.5)", () => {
  it("does not reallocate the canvas when asked for the size it already has", () => {
    vi.stubGlobal("location", { search: "?pixel=on" });
    vi.stubGlobal("window", { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 });
    vi.stubGlobal("document", { querySelector: () => null });
    const canvas = Object.assign(new EventTarget(), { style: {} });
    let ratio = 1;
    const sizes: string[] = [];
    const renderer = {
      domElement: canvas,
      getPixelRatio: () => ratio,
      setPixelRatio: (value: number) => void (ratio = value),
      setSize: (w: number, h: number) => void sizes.push(`${w}x${h}`),
      setRenderTarget: () => undefined,
      render: () => undefined,
      info: { autoReset: true, reset: () => undefined },
    };
    const layer = pixel({ renderer, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera() } as unknown as LookContext);
    layer.resize!(1280, 720, 1);
    const after = sizes.length;
    // A repeated resize, and a quality that keeps the same lines, change nothing on screen.
    layer.resize!(1280, 720, 1);
    layer.setQuality!(qualityProfile("high"));
    layer.resize!(1280, 720, 1);
    expect(sizes.length).toBe(after);
    // A real change still goes through.
    layer.resize!(1600, 720, 1);
    expect(sizes.length).toBe(after + 1);
    // Low draws fewer lines, so its canvas is smaller.
    layer.setQuality!(qualityProfile("low"));
    expect(sizes.length).toBe(after + 2);
    expect(new Set(sizes.slice(-2)).size).toBe(2);
  });
});
