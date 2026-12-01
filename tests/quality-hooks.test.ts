/** PERF-501.3: the hooks a quality level uses to take cost away. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { applyLighting } from "../src/render/lighting.ts";
import { cullByDistance, type Chunk } from "../src/render/chunks.ts";
import { CulledInstances, placed } from "../src/render/props/instances.ts";
import { createLook } from "../src/render/look.ts";
import type { LookContext } from "../src/render/layer.ts";
import { qualityProfile } from "../src/ui/displaySettings.ts";

describe("prop reach", () => {
  const items = [10, 60, 100, 200, 350].map((x) => placed(x, 0, 0, 0));
  const set = new CulledInstances("t", new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), items, 0, 380);

  it("draws every prop in its band at full reach", () => {
    set.cull(0, 0);
    expect(set.mesh.count).toBe(5);
  });

  it("scales the band's distances with the reach", () => {
    set.cull(0, 0, 0.5);
    expect(set.mesh.count).toBe(3);
    set.cull(0, 0, 0.25);
    expect(set.mesh.count).toBe(2);
  });
});

describe("draw distance", () => {
  const scene = (): THREE.Scene => {
    const s = new THREE.Scene();
    s.fog = new THREE.Fog("#000000", 10, 100);
    return s;
  };
  const renderer = {} as THREE.WebGLRenderer;

  it("leaves the fog as the preset says by default", () => {
    const s = scene();
    applyLighting(s, renderer, "dusk");
    const full = [(s.fog as THREE.Fog).near, (s.fog as THREE.Fog).far];
    s.userData.drawScale = 1;
    applyLighting(s, renderer, "dusk");
    expect([(s.fog as THREE.Fog).near, (s.fog as THREE.Fog).far]).toEqual(full);
  });

  it("closes the haze in by the scale, so what is left out was already fog", () => {
    const s = scene();
    applyLighting(s, renderer, "dusk");
    const far = (s.fog as THREE.Fog).far;
    s.userData.drawScale = 0.5;
    applyLighting(s, renderer, "dusk");
    expect((s.fog as THREE.Fog).far).toBeCloseTo(far * 0.5);
  });
});

describe("detail distance", () => {
  it("hides thin details beyond the distance it is given", () => {
    const camera = new THREE.PerspectiveCamera();
    camera.lookAt(0, 0, -1);
    camera.updateMatrixWorld();
    const make = (z: number, detail: boolean): Chunk => ({
      mesh: new THREE.Mesh(), sphere: new THREE.Sphere(new THREE.Vector3(0, 0, -z), 1), detail,
    });
    const chunks = [make(150, true), make(150, false)];
    cullByDistance(chunks, camera, 1000);
    expect(chunks.map((c) => c.mesh.visible)).toEqual([true, true]);
    cullByDistance(chunks, camera, 1000, 100);
    expect(chunks.map((c) => c.mesh.visible)).toEqual([false, true]);
  });
});

describe("Look.setQuality", () => {
  it("reaches layers made before and after it", () => {
    const seen: string[] = [];
    const look = createLook({} as LookContext, [() => ({ setQuality: (p) => seen.push(`first ${p.maxLines}`) })]);
    look.setQuality(qualityProfile("low"));
    look.add(() => ({ setQuality: (p) => seen.push(`later ${p.maxLines}`) }));
    expect(seen).toEqual(["first 270", "later 270"]);
  });
});
