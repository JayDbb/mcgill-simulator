/** The two grooves a bicycle leaves in snow. Cosmetic only, one draw call while any are left. */
import * as THREE from "three";
import { wheelsDown } from "../../player/tread.ts";
import { sampleTerrain } from "../../world/terrain.ts";
import { environmentOf } from "../environment.ts";
import type { LayerFactory } from "../layer.ts";
import { LIFT } from "./ground/build.ts";
import { RibbonIndex } from "./ground/lookup.ts";
import { ribbonsOf } from "./ground/ways.ts";

export const TRACKS = { count: 320, step: 0.3, width: 0.07, life: 30 } as const;

export interface Segment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  age: number;
}

type Contacts = readonly { x: number; z: number }[];

/** Turns wheel contacts into short lengths of groove, oldest first. */
export class TrackTrail {
  readonly segments: Segment[] = [];
  private last: Contacts | null = null;

  /** `wheels` is null while no wheel is on snow, which breaks the track. */
  step(wheels: Contacts | null, dt: number): void {
    for (const segment of this.segments) segment.age += dt;
    while (this.segments.length && this.segments[0]!.age >= TRACKS.life) this.segments.shift();
    const from = this.last;
    const moved = wheels && from ? Math.hypot(wheels[0]!.x - from[0]!.x, wheels[0]!.z - from[0]!.z) : 0;
    // A jump of several metres in one frame is a teleport or a called bike.
    if (!wheels || !from || moved > 3) {
      this.last = wheels;
      return;
    }
    if (moved < TRACKS.step) return;
    wheels.forEach((wheel, i) => {
      this.segments.push({ ax: from[i]!.x, az: from[i]!.z, bx: wheel.x, bz: wheel.z, age: 0 });
    });
    while (this.segments.length > TRACKS.count) this.segments.shift();
    this.last = wheels;
  }

  clear(): void {
    this.segments.length = 0;
    this.last = null;
  }
}

export const bikeTracks: LayerFactory = ({ scene, camera, world }) => {
  const trail = new TrackTrail();
  const walkways = new RibbonIndex(ribbonsOf(world));
  const positions = new Float32Array(TRACKS.count * 12);
  const colors = new Float32Array(TRACKS.count * 16);
  const index: number[] = [];
  for (let i = 0; i < TRACKS.count; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const color = new THREE.BufferAttribute(colors, 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", color);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -40,
  }));
  mesh.name = "bike-tracks";
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const target = new THREE.Vector3();
  let wheels: Contacts | null = null;

  return {
    setTreadSamples(samples) {
      wheels = wheelsDown(samples);
    },
    update({ dt, focus }) {
      if (environmentOf(scene).snowCover === 0) trail.clear();
      else {
        // Only under the game camera, and only with the wheels on the ground, not mid-hop.
        const following = camera.position.distanceTo(target.set(focus.x, focus.y, focus.z)) < 25;
        const onGround = Math.abs(focus.y - sampleTerrain(world.terrain, focus.x, focus.z)) < 0.08;
        trail.step(following && onGround ? wheels : null, dt);
      }
      trail.segments.forEach((segment, i) => {
        const { ax, az, bx, bz, age } = segment;
        const length = Math.hypot(bx - ax, bz - az) || 1;
        const [sx, sz] = [(-(bz - az) / length) * (TRACKS.width / 2), ((bx - ax) / length) * (TRACKS.width / 2)];
        // Fainter on cleared paving, where only a dusting lies.
        const paved = walkways.covered(bx, bz, 0, () => true);
        const lift = paved ? LIFT.paint + 0.008 : 0.012;
        const alpha = (paved ? 0.5 : 0.8) * Math.min(1, 2 * (1 - age / TRACKS.life));
        [[ax + sx, az + sz], [bx + sx, bz + sz], [bx - sx, bz - sz], [ax - sx, az - sz]].forEach(([x, z], k) => {
          positions.set([x!, sampleTerrain(world.terrain, x!, z!) + lift, z!], (i * 4 + k) * 3);
          colors.set([0.05, 0.08, 0.17, alpha], (i * 4 + k) * 4);
        });
      });
      geometry.setDrawRange(0, trail.segments.length * 6);
      mesh.visible = trail.segments.length > 0;
      position.needsUpdate = true;
      color.needsUpdate = true;
    },
  };
};
