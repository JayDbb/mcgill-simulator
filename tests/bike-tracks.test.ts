/** Riding leaves two tyre tracks in the snow, and no boot prints. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createBike } from "../src/player/bike.ts";
import { createPlayer } from "../src/player/controller.ts";
import { grassTreadUniform } from "../src/player/tread.ts";
import type { LayerFactory } from "../src/render/layer.ts";
import { bikeTracks, TRACKS, TrackTrail } from "../src/render/layers/bikeTracks.ts";
import { footprints } from "../src/render/layers/footprints.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

const world = flatWorld();
const collision = new FootprintCollision(world);

/** Rides 6 m north through the layer, as main.ts feeds it, and returns the named mesh. */
function ride(factory: LayerFactory, name: string, mounted: boolean): THREE.Mesh {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const layer = factory({ renderer: {} as THREE.WebGLRenderer, scene, camera, world, collision });
  for (let i = 0; i <= 60; i++) {
    const z = -i * 0.1;
    const bike = { ...createBike(collision, 0, z, 0), speed: 6 };
    const player = { ...createPlayer(collision, 0, z), mounted, anim: mounted ? "bike" as const : "walk" as const };
    camera.position.set(0, 3, z + 5);
    layer.setTreadSamples?.(grassTreadUniform(player, mounted ? bike : null));
    layer.update?.({ dt: 1 / 60, elapsed: i / 60, focus: { x: 0, y: 0, z } });
  }
  return scene.getObjectByName(name) as THREE.Mesh;
}

describe("snow tracks", () => {
  it("leaves no boot prints behind a bike, and still leaves them behind a walker", () => {
    expect(ride(footprints, "footprints", false).visible).toBe(true);
    expect(ride(footprints, "footprints", true).visible).toBe(false);
  });

  it("draws two grooves behind a bike and nothing behind a walker", () => {
    const tracks = ride(bikeTracks, "bike-tracks", true);
    expect(tracks.visible).toBe(true);
    // Two wheels over 6 m, one piece each per third of a metre or so.
    expect(tracks.geometry.drawRange.count / 6).toBeGreaterThan(30);
    expect(ride(bikeTracks, "bike-tracks", false).visible).toBe(false);
  });

  it("breaks the track in the air and across a called bike, and lets it fade", () => {
    const trail = new TrackTrail();
    const at = (z: number) => [{ x: 0, z: z - 0.55 }, { x: 0, z: z + 0.55 }];
    trail.step(at(0), 0.1);
    trail.step(at(-0.5), 0.1);
    expect(trail.segments).toHaveLength(2);
    trail.step(null, 0.1);
    trail.step(at(-2), 0.1);
    trail.step(at(-40), 0.1);
    expect(trail.segments).toHaveLength(2);
    for (let i = 1; i <= 400; i++) trail.step(at(-40 - i * 0.5), 0.01);
    expect(trail.segments.length).toBe(TRACKS.count);
    trail.step(null, TRACKS.life);
    expect(trail.segments).toHaveLength(0);
  });
});
