import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { EXPLORE, OrbitCamera } from "../src/camera/orbit.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { box, flatWorld } from "./helpers.ts";

const alcove = new FootprintCollision(flatWorld([box("wall", -3, 2, 3, 8)]));

describe("Explore camera collision", () => {
  it("pulls in immediately with a wall behind the player", () => {
    const orbit = new OrbitCamera();
    const blocked = orbit.place({ x: 0, y: 0, z: 0 }, alcove);

    expect(blocked.eye.z).toBeLessThan(1.8);
    expect(alcove.solidAt(blocked.eye.x, blocked.eye.y, blocked.eye.z)).toBe(false);

    const clear = orbit.place({ x: 4, y: 0, z: 0 }, alcove);
    expect(clear.eye.z).toBeCloseTo(4.6 * Math.cos(orbit.pitch));
  });

  it("pulls in when an edge probe hits a corner outside the centre ray", () => {
    const world = new FootprintCollision(flatWorld([box("corner", 0.15, 2, 1.15, 8)]));
    const orbit = new OrbitCamera();
    const { eye } = orbit.place({ x: 0, y: 0, z: 0 }, world);

    expect(eye.z).toBeLessThan(2);
  });

  it("keeps the eye above an uphill slope at maximum zoom", () => {
    const world = new FootprintCollision(flatWorld([], (_x, z) => z * 0.45));
    const orbit = new OrbitCamera();
    orbit.rotate(0, -240);
    orbit.scroll(10_000);
    const { eye } = orbit.place({ x: 0, y: 0, z: 0 }, world);

    expect(eye.y - world.terrainHeight(eye.x, eye.z)).toBeGreaterThanOrEqual(0.15);
    expect(eye.z).toBeLessThan(2);
  });

  it("keeps the near-plane corners clear beside a narrow post at a steep orbit", () => {
    const world = new FootprintCollision(flatWorld([box("post", 0.06, 4.02, 0.16, 5, 25)]));
    const feet = { x: 0, y: 0, z: 0 };
    const orbit = new OrbitCamera();
    orbit.pitch = 1.35;
    orbit.zoom = 4;
    const camera = new PerspectiveCamera(EXPLORE.fov, 16 / 9, EXPLORE.near, 2000);
    const { eye, target } = orbit.place(feet, world, camera.aspect);
    camera.position.set(eye.x, eye.y, eye.z);
    camera.lookAt(target.x, target.y, target.z);
    camera.updateMatrixWorld();

    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        const corner = new Vector3(x, y, -1).unproject(camera);
        expect(world.solidAt(corner.x, corner.y, corner.z)).toBe(false);
      }
    }
  });
});
