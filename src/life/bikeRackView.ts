/**
 * Draws the bike racks and the bikes parked in them: two instanced meshes, so two draw calls near
 * a rack and none where no rack is in range.
 */
import * as THREE from "three";
import { RACK, RACK_SLOTS, RACK_STATIONS, stationPoint } from "../player/bikeRacks.ts";
import { CulledInstances, placed, type Placed } from "../render/props/instances.ts";
import { Kit } from "../render/props/kit.ts";
import { PALETTE } from "../render/tokens.ts";
import type { WorldCollision } from "../world/types.ts";
import { bikeGeometry } from "./bikeMesh.ts";

/** Metres from the camera within which racks are drawn. */
const DRAW_DISTANCE = 70;
const RECULL_DISTANCE = 4;

/** A snow-capped copper-green rail with a hoop per bike and a lit marker post at one end. */
export function rackGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  const half = (RACK.slots * RACK.spacing) / 2;
  // Local -z is forward, toward the rail.
  const z = -RACK.rail;
  kit.box(0, 0.62, z, half * 2, 0.07, 0.07, PALETTE.verdigris, PALETTE.snowLight);
  for (const x of [-half, half]) kit.post(x, z, -0.2, 0.66, 0.05, 0.05, 6, PALETTE.verdigris, PALETTE.snowLight);
  for (let i = 0; i < RACK.slots; i++) {
    const centre = (i - (RACK.slots - 1) / 2) * RACK.spacing;
    for (const side of [-0.09, 0.09]) {
      kit.limb([centre + side, -0.2, z + 0.28], [centre + side, 0.42, z + 0.28], 0.022, 0.022, 4, PALETTE.verdigris);
      kit.limb([centre + side, 0.42, z + 0.28], [centre + side, 0.62, z], 0.022, 0.022, 4, PALETTE.verdigris);
    }
  }
  const post = half + 0.22;
  kit.post(post, z, -0.2, 1.55, 0.05, 0.045, 6, PALETTE.deepShadow);
  kit.box(post, 1.42, z, 0.34, 0.34, 0.06, PALETTE.accent, PALETTE.snowLight);
  // A little wheel on the sign, so the rack can be told apart without colour.
  for (const face of [-0.036, 0.036]) {
    const at = (i: number): [number, number, number] => {
      const angle = (i / 10) * Math.PI * 2;
      return [post + Math.cos(angle) * 0.11, 1.42 + Math.sin(angle) * 0.11, z + face];
    };
    for (let i = 0; i < 10; i++) kit.limb(at(i), at(i + 1), 0.018, 0.018, 4, PALETTE.snowLight);
  }
  kit.post(post, z, 1.6, 1.68, 0.06, 0.03, 6, PALETTE.warmLight);
  return kit.geometry();
}

export interface BikeRackView {
  root: THREE.Group;
  /** `taken` is the slot whose bike is out; `at` is the camera. */
  sync(taken: string | null, at: { x: number; z: number }): void;
}

export function createBikeRackView(collision: WorldCollision): BikeRackView {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const place = (x: number, z: number, heading: number): Placed => placed(x, collision.terrainHeight(x, z), z, heading);
  const stands = RACK_STATIONS.map((station) => {
    const middle = stationPoint(station, 0, 0);
    return place(middle.x, middle.z, station.heading);
  });
  const slots = RACK_SLOTS.map((slot) => ({ id: slot.id, item: place(slot.x, slot.z, slot.heading) }));
  /** Edited in place when a bike is taken. */
  const parked: Placed[] = slots.map((slot) => slot.item);
  const sets = [
    new CulledInstances("bike-racks", rackGeometry(), material, stands, 0, DRAW_DISTANCE),
    new CulledInstances("bike-rack-bikes", bikeGeometry().geometry, material, parked, 0, DRAW_DISTANCE),
  ];
  const root = new THREE.Group();
  root.name = "bike-rack-view";
  root.add(...sets.map((set) => set.mesh));
  let culled: { x: number; z: number; taken: string | null } | null = null;
  return {
    root,
    sync(taken, at) {
      if (culled && culled.taken === taken && Math.hypot(at.x - culled.x, at.z - culled.z) < RECULL_DISTANCE) return;
      culled = { x: at.x, z: at.z, taken };
      parked.splice(0, parked.length, ...slots.filter((slot) => slot.id !== taken).map((slot) => slot.item));
      for (const set of sets) set.cull(at.x, at.z);
    },
  };
}
