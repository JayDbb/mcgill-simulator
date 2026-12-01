/** ART-104.4: footprints that fade behind the player. Cosmetic only, one draw call. */
import * as THREE from "three";
import { wheelsDown } from "../../player/tread.ts";
import { sampleTerrain } from "../../world/terrain.ts";
import type { TerrainGrid } from "../../world/types.ts";
import { environmentOf } from "../environment.ts";
import type { LayerFactory } from "../layer.ts";
import { LIFT } from "./ground/build.ts";
import { RibbonIndex } from "./ground/lookup.ts";
import { ribbonsOf } from "./ground/ways.ts";

export const FOOTPRINTS = { count: 64, stride: 0.72, apart: 0.13, length: 0.34, width: 0.16, life: 24 } as const;

export interface Print {
  x: number;
  z: number;
  /** Unit walking direction. */
  dx: number;
  dz: number;
  age: number;
}

/** Decides where prints go: one per stride, alternating feet, only while walking on the ground. */
export class Trail {
  readonly prints: Print[] = [];
  private last: { x: number; z: number } | null = null;
  private left = false;

  step(feet: { x: number; z: number }, onGround: boolean, dt: number): void {
    for (const print of this.prints) print.age += dt;
    while (this.prints.length && this.prints[0]!.age >= FOOTPRINTS.life) this.prints.shift();
    if (!onGround) {
      this.last = null;
      return;
    }
    const from = this.last;
    const distance = from ? Math.hypot(feet.x - from.x, feet.z - from.z) : 0;
    // A jump of several metres in one frame is a teleport, not a walk.
    if (!from || distance > 4) {
      this.last = { x: feet.x, z: feet.z };
      return;
    }
    if (distance < FOOTPRINTS.stride) return;
    const dx = (feet.x - from.x) / distance;
    const dz = (feet.z - from.z) / distance;
    this.left = !this.left;
    const side = this.left ? FOOTPRINTS.apart : -FOOTPRINTS.apart;
    this.prints.push({ x: feet.x + dz * side, z: feet.z - dx * side, dx, dz, age: 0 });
    if (this.prints.length > FOOTPRINTS.count) this.prints.shift();
    this.last = { x: feet.x, z: feet.z };
  }
}

/** A boot sole as a few hard pixels, toe row first: ball of the foot, gap, heel. */
function soleTexture(): THREE.DataTexture {
  const rows = [".###.", "#####", "#####", "#####", ".###.", ".....", ".....", ".###.", ".###.", ".###."];
  const data = new Uint8Array(5 * rows.length * 4);
  rows.forEach((row, y) => [...row].forEach((cell, x) => data.set([255, 255, 255, cell === "#" ? 255 : 0], (y * 5 + x) * 4)));
  const texture = new THREE.DataTexture(data, 5, rows.length);
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Corners as [across, along]; the first two are the toe, matching the texture's first row. */
const CORNERS = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const;

/** Writes each print's quad onto the ground, `lift` above the terrain, with its fade as alpha. */
export function writePrints(
  prints: readonly Print[], grid: TerrainGrid, surface: (print: Print) => { lift: number; strength: number },
  positions: Float32Array, colors: Float32Array,
): void {
  prints.forEach((print, i) => {
    const { lift, strength } = surface(print);
    const alpha = strength * Math.min(1, 2 * (1 - print.age / FOOTPRINTS.life));
    CORNERS.forEach(([across, along], k) => {
      const x = print.x + (print.dz * across * FOOTPRINTS.width) / 2 + (print.dx * along * FOOTPRINTS.length) / 2;
      const z = print.z - (print.dx * across * FOOTPRINTS.width) / 2 + (print.dz * along * FOOTPRINTS.length) / 2;
      positions.set([x, sampleTerrain(grid, x, z) + lift, z], (i * 4 + k) * 3);
      // A cool shadow colour, so a print reads on both snow and cleared paving.
      colors.set([0.05, 0.08, 0.17, alpha], (i * 4 + k) * 4);
    });
  });
}

/** The title and review cameras also have a focus point, but they look from much further away. */
const FOLLOW_DISTANCE = 25;

export const footprints: LayerFactory = ({ scene, camera, world, collision }) => {
  const trail = new Trail();
  const walkways = new RibbonIndex(ribbonsOf(world));
  const positions = new Float32Array(FOOTPRINTS.count * 12);
  const colors = new Float32Array(FOOTPRINTS.count * 16);
  const uvs = new Float32Array(FOOTPRINTS.count * 8);
  const index: number[] = [];
  for (let i = 0; i < FOOTPRINTS.count; i++) {
    uvs.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const color = new THREE.BufferAttribute(colors, 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", color);
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map: soleTexture(), vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -40,
  }));
  mesh.name = "footprints";
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const target = new THREE.Vector3();
  let riding = false;

  return {
    setTreadSamples(samples) {
      riding = wheelsDown(samples) !== null;
    },
    update({ dt, focus }) {
      const following = camera.position.distanceTo(target.set(focus.x, focus.y, focus.z)) < FOLLOW_DISTANCE;
      const onGround = following && Math.abs(focus.y - collision.terrainHeight(focus.x, focus.z)) < 0.06;
      const snowy = environmentOf(scene).snowCover > 0;
      // Prints need snow: without it the trail is cleared and starts again.
      if (!snowy) trail.prints.length = 0;
      // A rider's boots do not touch the snow; the bike leaves its own tracks.
      trail.step(focus, snowy && onGround && !riding, dt);
      writePrints(trail.prints, world.terrain, (print) =>
        // Prints are fainter on cleared paving, where only a dusting lies.
        walkways.covered(print.x, print.z, 0, () => true)
          ? { lift: LIFT.paint + 0.008, strength: 0.6 }
          : { lift: 0.012, strength: 0.95 }, positions, colors);
      geometry.setDrawRange(0, trail.prints.length * 6);
      mesh.visible = trail.prints.length > 0;
      position.needsUpdate = true;
      color.needsUpdate = true;
    },
  };
};
