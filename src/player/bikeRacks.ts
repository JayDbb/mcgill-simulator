/**
 * Bike racks beside campus paths, where a bike can be picked up. Our own design and places: they
 * copy no bike-share service. The player has one bike, so taking another puts the last one back.
 */
import type { Post } from "../world/propCollision.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";
import { createBike, type BikeState } from "./bike.ts";
import type { PlayerState } from "./controller.ts";
import { RIDE_PROMPT_DISTANCE } from "./ride.ts";

export interface RackStation {
  id: string;
  x: number;
  z: number;
  /** Which way the parked bikes face, into the rail and away from the path. Same convention as yaw. */
  heading: number;
}

/** Local metres, each beside a mapped path; tests check the spots against the real campus. */
export const RACK_STATIONS: readonly RackStation[] = [
  { id: "library", x: -64.4, z: 48.9, heading: 2.178 },
  { id: "arts", x: -159.5, z: -148.7, heading: -1.335 },
  { id: "leacock", x: -191.8, z: -85.4, heading: 0.641 },
  { id: "burnside", x: 58.5, z: -95.2, heading: 0.636 },
  { id: "engineering", x: -77.8, z: -247.3, heading: 0.536 },
];

export const RACK = {
  slots: 4,
  spacing: 0.75,
  /** The rail stands this far in front of the middle of a parked bike. */
  rail: 1.05,
  railRadius: 0.05,
} as const;

export interface RackSlot {
  /** Such as "arts-2". */
  id: string;
  x: number;
  z: number;
  heading: number;
}

/** The point `right` and `forward` metres from a station. */
export function stationPoint(station: RackStation, right: number, forward: number): { x: number; z: number } {
  const [sin, cos] = [Math.sin(station.heading), Math.cos(station.heading)];
  return { x: station.x + cos * right + sin * forward, z: station.z + sin * right - cos * forward };
}

export const RACK_SLOTS: readonly RackSlot[] = RACK_STATIONS.flatMap((station) =>
  Array.from({ length: RACK.slots }, (_, i) => ({
    id: `${station.id}-${i}`,
    heading: station.heading,
    ...stationPoint(station, (i - (RACK.slots - 1) / 2) * RACK.spacing, 0),
  })));

/** The rails are solid, so nobody walks or rides through a rack. */
export function rackPosts(collision: WorldCollision): Post[] {
  const half = (RACK.slots * RACK.spacing) / 2;
  return RACK_STATIONS.map((station) => {
    const a = stationPoint(station, -half, RACK.rail);
    const b = stationPoint(station, half, RACK.rail);
    const ground = collision.terrainHeight(station.x, station.z);
    return { x: a.x, z: a.z, x2: b.x, z2: b.z, radius: RACK.railRadius, base: ground - 1, top: ground + 1.2 };
  });
}

/** The nearest parked bike a rider on foot can reach, or null. `taken` is the slot already empty. */
export function nearestRackBike(
  state: PlayerState,
  taken: string | null,
  collision: WorldCollision,
): { slot: RackSlot; distance: number } | null {
  if (state.mounted || state.mode !== "ground") return null;
  const near = RACK_SLOTS.flatMap((slot) => {
    const distance = Math.hypot(state.position.x - slot.x, state.position.z - slot.z);
    return slot.id !== taken && distance <= RIDE_PROMPT_DISTANCE ? [{ slot, distance }] : [];
  }).sort((a, b) => a.distance - b.distance);
  const clear = (slot: RackSlot): boolean => {
    const to: Vec3 = { x: slot.x, y: state.position.y, z: slot.z };
    return collision.sweepCapsule(state.position, to, 0.05, 1.75).length === 0;
  };
  return near.find(({ slot }) => clear(slot)) ?? null;
}

/** The bike from a slot, turned round to face out of the rack, ready to roll. */
export function takeRackBike(collision: WorldCollision, slot: RackSlot): BikeState {
  return createBike(collision, slot.x, slot.z, slot.heading + Math.PI);
}
