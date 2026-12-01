import { LANDMARKS } from "../../render/landmarks/registry.ts";

/** Pack ids of the buildings the game models by hand: the hero landmarks. */
export function heroIds(): ReadonlySet<string> {
  return new Set(LANDMARKS.flatMap((landmark) => landmark.replaces));
}
