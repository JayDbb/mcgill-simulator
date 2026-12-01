/** Photo mode's camera on the real campus: free to go high, low and far, never through a wall, a ceiling or the ground. */
import { PerspectiveCamera, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { PHOTO, PhotoCamera } from "../src/photo/photoCamera.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { Vec3, WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";
import { approaches, FULL, gameCampus, random, solidProbe, standable, type SolidProbe } from "./robustness.ts";

const SAMPLES = FULL ? 60_000 : 2_500;

let world: WorldData;
let collision: FootprintCollision;
let probe: SolidProbe;
beforeAll(async () => {
  const pack = await loadRealWorld();
  const campus = gameCampus(pack);
  world = campus.drawn;
  collision = new FootprintCollision(pack, campus.overrides);
  probe = solidProbe(world);
});

function clipping(camera: PerspectiveCamera, eye: Vec3, target: Vec3): string | null {
  camera.position.set(eye.x, eye.y, eye.z);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
  if (collision.solidAt(eye.x, eye.y, eye.z)) return "eye inside a building";
  if (eye.y < collision.terrainHeight(eye.x, eye.z)) return "eye below ground";
  for (const u of [-1, 0, 1]) {
    for (const v of [-1, 0, 1]) {
      const p = new Vector3(u, v, -1).unproject(camera);
      if (collision.solidAt(p.x, p.y, p.z)) return `near plane (${u},${v}) inside a building`;
      if (collision.terrainHeight(p.x, p.z) - p.y > 0) return `near plane (${u},${v}) below ground`;
    }
  }
  return null;
}

function sweep(seed: number, count: number, feet: (next: () => number) => Vec3): void {
  const next = random(seed);
  const failures: string[] = [];
  for (let i = 0; i < count; i++) {
    const at = feet(next);
    const photo = new PhotoCamera();
    photo.start({ yaw: next() * Math.PI * 2, pitch: 0.25, zoom: 1 });
    // Mostly the extremes, where a free camera is most likely to go wrong.
    const pick = (low: number, high: number): number => (next() < 0.5 ? (next() < 0.5 ? low : high) : low + (high - low) * next());
    photo.setPitch(pick(PHOTO.minPitch, PHOTO.maxPitch));
    photo.setHeight(pick(PHOTO.minHeight, PHOTO.maxHeight));
    photo.setZoom(pick(PHOTO.minZoom, PHOTO.maxZoom));
    const aspect = [0.46, 1, 16 / 9, 2.4][Math.floor(next() * 4)]!;
    const camera = new PerspectiveCamera(photo.fov(aspect), aspect, 0.1, 2000);
    const { eye, target } = photo.place(at, collision, aspect);
    if (collision.solidAt(target.x, target.y, target.z)) failures.push(`target inside a building at ${at.x.toFixed(1)},${at.z.toFixed(1)}`);
    const why = clipping(camera, eye, target);
    if (why) failures.push(`${why}: feet ${at.x.toFixed(2)},${at.y.toFixed(2)},${at.z.toFixed(2)} yaw ${photo.yaw.toFixed(2)} pitch ${photo.pitch.toFixed(2)} height ${photo.height} zoom ${photo.zoom.toFixed(2)}`);
  }
  expect(failures.slice(0, 10), `${failures.length} bad views`).toEqual([]);
}

describe("photo mode camera", () => {
  it("clamps tilt, height and distance to its limits", () => {
    const photo = new PhotoCamera();
    photo.start({ yaw: 0, pitch: 9, zoom: 99 });
    expect(photo.pitch).toBe(PHOTO.maxPitch);
    expect(photo.zoom).toBe(PHOTO.maxZoom);
    photo.turn(0, -99);
    expect(photo.pitch).toBe(PHOTO.minPitch);
    photo.setHeight(99);
    expect(photo.height).toBe(PHOTO.maxHeight);
    photo.setHeight(-99);
    expect(photo.height).toBe(PHOTO.minHeight);
    photo.zoomBy(1e-6);
    expect(photo.zoom).toBe(PHOTO.minZoom);
  });

  it("starts from the game camera's view", () => {
    const photo = new PhotoCamera();
    photo.start({ yaw: 1.2, pitch: 0.4, zoom: 1.5 });
    expect([photo.yaw, photo.pitch, photo.zoom, photo.height]).toEqual([1.2, 0.4, 1.5, 0]);
  });

  it("stays out of walls, ceilings and the ground in the open", () => {
    const { minX, minZ, cellSize, cols, rows } = world.terrain;
    sweep(5, SAMPLES, (next) => {
      for (;;) {
        const x = minX + next() * cols * cellSize;
        const z = minZ + next() * rows * cellSize;
        if (standable(x, z, world, probe)) return { x, y: collision.surfaceHeight(x, z), z };
      }
    });
  }, 600_000);

  it("stays out of walls, ceilings and the ground beside buildings", () => {
    const spots = world.buildings.filter((b) => b.solid)
      .flatMap((b, i) => approaches(world, collision, probe, b, 4, random(i + 3)));
    expect(spots.length).toBeGreaterThan(100);
    sweep(9, SAMPLES, (next) => {
      const a = spots[Math.floor(next() * spots.length)]!;
      return { x: a.x, y: collision.surfaceHeight(a.x, a.z), z: a.z };
    });
  }, 600_000);

  it("keeps the point it looks at under a ceiling", () => {
    const photo = new PhotoCamera();
    photo.start({ yaw: 0, pitch: 0.2, zoom: 1 });
    photo.setHeight(PHOTO.maxHeight);
    const low = {
      raycast: (origin: Vec3, direction: Vec3, max: number) =>
        direction.y === 1 && max > 0.5 ? { distance: 0.8, point: origin } : null,
    } as unknown as FootprintCollision;
    expect(photo.reachableHeight({ x: 0, y: 0, z: 0 }, low)).toBeCloseTo(0.8 - PHOTO.ceilingMargin);
  });
});
