/**
 * The bike as a registered feature (FEAT-220): the "interact" key rides a bike within reach (the player's
 * own, or one from a rack) and gets off again. main.ts keeps the bike state; this holds the rules.
 */
import type { Feature } from "../features/registry.ts";
import type { WorldCollision } from "../world/types.ts";
import { takeRackBike, type nearestRackBike } from "./bikeRacks.ts";
import type { BikeState } from "./bike.ts";
import type { PlayerState } from "./controller.ts";
import { dismountBike, mountBike } from "./ride.ts";

export interface BikeFeatureHost {
  collision: WorldCollision;
  orbit: { yaw: number };
  player(): PlayerState;
  bike(): BikeState;
  /** The rack bike the key would take: only when it is nearer than the player's own bike. */
  offeredRack(): ReturnType<typeof nearestRackBike>;
  /** The walker is on the bike; `slot` is the rack slot it came from, if any. */
  mounted(player: PlayerState, bike: BikeState, slot: string | null): void;
  dismounted(player: PlayerState, bike: BikeState): void;
}

const PROMPTS = {
  ride: { en: "E Ride", fr: "E Monter à vélo" },
  rack: { en: "E Take a bike", fr: "E Prendre un vélo" },
  dismount: { en: "E Dismount", fr: "E Descendre du vélo" },
} as const;

export function bikeFeature(host: BikeFeatureHost): Feature {
  return {
    id: "bike",
    title: { en: "Bike", fr: "Vélo" },
    action: "interact",
    contextPriority: 20,
    bar: { icon: "bike", hint: { en: "Stand beside a bike", fr: "Place-toi près d'un vélo" } },
    where: { onFoot: true },
    available: () => host.player().rideAvailable || host.offeredRack() !== null,
    isActive: () => host.player().mounted,
    prompt: () => {
      if (host.player().mounted) return PROMPTS.dismount;
      if (host.offeredRack()) return PROMPTS.rack;
      return host.player().rideAvailable ? PROMPTS.ride : null;
    },
    start() {
      const offered = host.offeredRack();
      const wanted = offered ? takeRackBike(host.collision, offered.slot) : host.bike();
      const result = mountBike(host.player(), wanted, host.collision);
      if (!result) return;
      host.orbit.yaw = result.bike.yaw;
      host.mounted(result.player, result.bike, offered ? offered.slot.id : null);
    },
    stop() {
      const result = dismountBike(host.player(), host.bike(), host.collision);
      if (result) host.dismounted(result.player, result.bike);
    },
  };
}
