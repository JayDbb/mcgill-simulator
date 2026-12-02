/** Place search and the waypoint arrow as a registered feature (FEAT-220); its keys (P, O) and button are unchanged. */
import type { Feature } from "../../features/registry.ts";
import type { Wayfinding } from "./wayfinding.ts";

/** `heading` is the direction the camera faces, in radians (the arrow is drawn against it). */
export function wayfindingFeature(wayfinding: Wayfinding, heading: () => number): Feature {
  return {
    id: "wayfinding",
    title: { en: "Find a place", fr: "Trouver un lieu" },
    action: "findPlace",
    blocksMovement: true,
    isActive: () => wayfinding.isOpen(),
    start: () => wayfinding.open(),
    stop: () => wayfinding.close(),
    update: (_dt, ctx) => wayfinding.update(ctx.x, ctx.z, heading(), ctx.now),
  };
}
