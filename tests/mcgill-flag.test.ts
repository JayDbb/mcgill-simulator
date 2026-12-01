/** The owner's one McGill flag on the Arts Building pole: behind one switch, tiny, and still when asked. */
import * as THREE from "three";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ARTS_POLE } from "../src/render/landmarks/arts.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import { FLAG_TRIANGLES, HANG, flagGeometry, makeMcgillFlag } from "../src/render/layers/mcgillFlag.ts";
import { CROWN_AT, EMBLEM, FLAG, MARTLET_AT, SHOW_MCGILL_FLAG, emblemPixels, flagLift } from "../src/render/mcgillFlag.ts";
import type { WorldData } from "../src/world/types.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";

let world: WorldData;
beforeAll(async () => {
  world = await loadRealWorld();
});
afterEach(() => vi.unstubAllGlobals());

const context = (scene: THREE.Scene, w: WorldData) => ({ scene, world: w }) as never;

describe("McGill flag switch", () => {
  it("is on in the game", () => {
    expect(SHOW_MCGILL_FLAG).toBe(true);
  });

  it("adds no mesh when the switch is off", () => {
    const scene = new THREE.Scene();
    makeMcgillFlag(false)(context(scene, world));
    expect(scene.children).toHaveLength(0);
  });

  it("adds nothing where the Arts Building is not in the pack", () => {
    const scene = new THREE.Scene();
    makeMcgillFlag(true)(context(scene, flatWorld([box("way/1", 0, 0, 10, 10)])));
    expect(scene.children).toHaveLength(0);
  });

  it("adds exactly one small mesh when on: one draw call, a few hundred triangles at most", () => {
    const scene = new THREE.Scene();
    makeMcgillFlag(true)(context(scene, world));
    const meshes = scene.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
    expect(meshes.map((m) => m.name)).toEqual(["mcgill-flag"]);
    const geometry = meshes[0]!.geometry;
    expect(geometry.index!.count / 3).toBe(FLAG_TRIANGLES);
    expect(FLAG_TRIANGLES).toBeLessThanOrEqual(200);
    // Hung at the top of the pole, over the Arts Building.
    expect(meshes[0]!.position.y).toBeGreaterThan(ARTS_POLE.top);
  });

  it("builds the halyard and finial into the landmark when on, above the old bare pole", () => {
    const built = buildLandmarks(world);
    const range = built.ranges.find((r) => r.name === "arts")!;
    const position = built.geometry.getAttribute("position");
    let top = -Infinity;
    for (let i = range.start; i < range.start + range.count; i++) top = Math.max(top, position.getY(i));
    expect(top).toBeGreaterThan(range.datum + ARTS_POLE.top + 0.2);
  });
});

describe("McGill flag cloth", () => {
  it("is a flat grid with uvs inside the texture", () => {
    const geometry = flagGeometry();
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      expect(uv.getX(i)).toBeGreaterThanOrEqual(0);
      expect(uv.getX(i)).toBeLessThanOrEqual(1);
    }
  });

  it("puts the red chief on the top edge across the full width, white below, with a flag-like droop", () => {
    const geometry = flagGeometry();
    const position = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    const px = emblemPixels();
    const redAt = (u: number, v: number): boolean => {
      const x = Math.min(EMBLEM.width - 1, Math.floor(u * EMBLEM.width));
      const y = Math.min(EMBLEM.height - 1, Math.floor(v * EMBLEM.height));
      return px[(y * EMBLEM.width + x) * 4 + 1]! < 100;
    };
    let top = -Infinity;
    for (let i = 0; i < position.count; i++) top = Math.max(top, position.getY(i));
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i);
      // The cloth runs along +x from the pole and hangs down -y; the top edge samples the top of the picture.
      expect(position.getX(i)).toBeGreaterThanOrEqual(0);
      if (position.getY(i) === top && u > 0.5) expect(redAt(Math.min(u, 0.99), uv.getY(i) - 0.02)).toBe(true);
      if (position.getY(i) === -FLAG.height) expect(redAt(Math.min(u, 0.99), Math.max(uv.getY(i), 0.01))).toBe(false);
    }
    // The whole top row of the picture is red, so the chief spans the full width.
    for (let x = 0; x < EMBLEM.width; x += 8) expect(redAt((x + 0.5) / EMBLEM.width, 0.99)).toBe(true);
    expect(HANG * (180 / Math.PI)).toBeLessThanOrEqual(15.01);
  });

  it("has a red chief over white with red martlets, in original pixels", () => {
    const px = emblemPixels();
    expect(px.length).toBe(EMBLEM.width * EMBLEM.height * 4);
    const red = (x: number, yFromTop: number): boolean => px[((EMBLEM.height - 1 - yFromTop) * EMBLEM.width + x) * 4 + 1]! < 100;
    expect(red(1, 0)).toBe(true);
    expect(red(1, 60)).toBe(false);
    // The zigzag: the chief reaches deeper at a tooth tip than in a notch.
    const depth = (x: number): number => { let y = 0; while (red(x, y)) y++; return y; };
    expect(depth(48)).toBeGreaterThan(depth(64) + 8);
    expect(depth(48)).toBeGreaterThan(depth(32));
    // The chief is about a third of the cloth at its middle depth.
    const mean = Array.from({ length: EMBLEM.width - 32 }, (_, i) => depth(i + 32)).reduce((a, b) => a + b) / (EMBLEM.width - 32);
    expect(mean / EMBLEM.height).toBeGreaterThan(0.28);
    expect(mean / EMBLEM.height).toBeLessThan(0.38);
    // Three martlets, two over one, each red at its body.
    for (const [x, y] of MARTLET_AT) expect(red(x + 10, y + 6)).toBe(true);
    expect(MARTLET_AT.map(([, y]) => y)).toEqual([40, 40, 60]);
    expect(red(64, 46)).toBe(false);
    // The crown is a five-point off-white mark on the red: five spike tips, each red between.
    for (const dx of [2, 7, 12, 17, 22]) expect(red(CROWN_AT[0] + dx, CROWN_AT[1])).toBe(false);
    for (const dx of [4, 9, 14, 19]) expect(red(CROWN_AT[0] + dx + 1, CROWN_AT[1])).toBe(true);
    expect(red(CROWN_AT[0] + 12, CROWN_AT[1] + 5)).toBe(true);
    expect(red(CROWN_AT[0] + 10, CROWN_AT[1] + 5)).toBe(false);
    expect(red(CROWN_AT[0] - 1, CROWN_AT[1] + 1)).toBe(true);
    expect(FLAG.width / FLAG.height).toBeCloseTo(1.6, 2);
    expect(EMBLEM.width / EMBLEM.height).toBeCloseTo(1.6, 2);
  });

  it("flies in a strong dry wind, hangs when calm or wet", () => {
    expect(flagLift(1.3, 0)).toBeGreaterThan(flagLift(1, 0));
    expect(flagLift(1, 0)).toBeGreaterThan(flagLift(0.8, 0));
    expect(flagLift(0.6, 0)).toBe(0);
    expect(flagLift(1.9, 1)).toBeLessThan(0.2);
  });
});

describe("McGill flag motion", () => {
  const run = (reduced: boolean) => {
    vi.stubGlobal("document", { documentElement: { classList: { contains: (n: string) => reduced && n === "reduced-motion" } } });
    const scene = new THREE.Scene();
    scene.userData.environment = { time: "dusk", weather: "overcast", season: "winter" };
    const layer = makeMcgillFlag(true)(context(scene, world));
    const material = (scene.getObjectByName("mcgill-flag") as THREE.Mesh).material as THREE.MeshLambertMaterial;
    const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: "#include <common>#include <beginnormal_vertex>#include <begin_vertex>", fragmentShader: "" };
    material.onBeforeCompile(shader as never, {} as never);
    for (let i = 0; i < 30; i++) layer.update!({ dt: 1 / 30, elapsed: i / 30, focus: { x: 0, y: 0, z: 0 } });
    return shader.uniforms;
  };

  it("waves with time and does not when reduced motion is on", () => {
    const moving = run(false);
    expect(moving.uTime!.value).toBeGreaterThan(0.9);
    expect(moving.uRipple!.value).toBeGreaterThan(0.1);
    const held = run(true);
    expect(held.uTime!.value).toBe(0);
    expect(held.uRipple!.value).toBe(0);
  });
});
