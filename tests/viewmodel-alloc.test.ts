/**
 * FEAT-227: the first-person hand allocates nothing per frame. Two checks: every vector, matrix, quaternion,
 * euler, colour and object the code makes through `THREE.*` is counted (and must be none once it is built),
 * and the heap must not grow by an object a frame.
 */
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import type { LookContext } from "../src/render/layer.ts";
import { viewmodel, viewmodelInput } from "../src/render/viewmodel/viewmodel.ts";

const counter = vi.hoisted(() => ({ armed: false, made: 0 }));

vi.mock("three", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const wrapped: Record<string, unknown> = { ...actual };
  for (const name of ["Vector2", "Vector3", "Vector4", "Matrix3", "Matrix4", "Quaternion", "Euler", "Color", "Box3", "Sphere", "Object3D", "Mesh", "Group"]) {
    const Base = actual[name] as new (...args: unknown[]) => object;
    wrapped[name] = class extends Base {
      constructor(...args: unknown[]) {
        super(...args);
        if (counter.armed) counter.made++;
      }
    };
  }
  return wrapped;
});

function context(): LookContext {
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

describe("allocation per frame", () => {
  it("makes no vector, matrix, quaternion or object in any state, and the heap does not grow by an object a frame", () => {
    const layer = viewmodel(context());
    const state = viewmodelInput.state;
    viewmodelInput.visible = true;
    const states = [
      { item: "snow", hand: "empty", pack: 0, swing: 0 },
      { item: "snow", hand: "packing", pack: 0.5, swing: 0 },
      { item: "snow", hand: "ready", pack: 1, swing: 0 },
      { item: "snow", hand: "throwing", pack: 1, swing: 0.2 },
      { item: "snow", hand: "empty", pack: 0, swing: 0.8 },
      { item: "racket", hand: "packing", pack: 0.6, swing: 0 },
      { item: "racket", hand: "throwing", pack: 1, swing: 0.4 },
      { item: "poles", hand: "empty", pack: 0, swing: 0.3 },
    ] as const;
    const frame = { dt: 1 / 60, elapsed: 0, focus: { x: 0, y: 0, z: 0 } };
    const one = (i: number): void => {
      Object.assign(state, states[i % states.length]);
      frame.elapsed = i / 60;
      layer.update!(frame);
      layer.overlay!();
    };
    for (let i = 0; i < 3000; i++) one(i);

    counter.made = 0;
    counter.armed = true;
    for (let i = 0; i < 5000; i++) one(i);
    counter.armed = false;
    expect(counter.made).toBe(0);
    // The control: the counter really sees what code makes through THREE.
    counter.armed = true;
    new THREE.Vector3();
    counter.armed = false;
    expect(counter.made).toBe(1);

    // About 100 bytes a frame is the boxing of the frame's own numbers; a leaked object or matrix is far more.
    const grown: number[] = [];
    for (let chunk = 0; chunk < 41; chunk++) {
      const before = process.memoryUsage().heapUsed;
      for (let i = 0; i < 3000; i++) one(i);
      grown.push(process.memoryUsage().heapUsed - before);
    }
    const median = grown.sort((a, b) => a - b)[20]!;
    viewmodelInput.visible = false;
    expect(median / 3000).toBeLessThan(300);
  });
});
