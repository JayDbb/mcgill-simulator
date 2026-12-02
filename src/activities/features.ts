/** The winter activities as registered features (FEAT-220); their keys (L, J) and touch buttons are unchanged. */
import type { Feature } from "../features/registry.ts";
import type { Activities } from "./activities.ts";

/** Sit on the sled at a spot, stand up again. The context action key (E) does the same. */
export function sledFeature(activities: Activities): Feature {
  return {
    id: "sled",
    title: { en: "Sled", fr: "Luge" },
    action: "sled",
    where: { season: ["winter"] },
    // The spot, the season and the Campus Dash are all checked by the activity itself.
    available: () => activities.sledOffered(),
    contextPriority: 10,
    // One text for both activities: sled hints while riding, snowball hints while packing.
    prompt: () => activities.prompt(),
    touch: { label: { en: "Sled", fr: "Luge" } },
    isActive: () => activities.riding,
    start: () => activities.pressSled(),
    stop: () => activities.pressSled(),
  };
}

/** Pack a snowball, then throw it. */
export function snowballFeature(activities: Activities): Feature {
  return {
    id: "snowball",
    title: { en: "Snowball", fr: "Boule de neige" },
    action: "snowball",
    where: { season: ["winter"], onFoot: true },
    available: () => activities.snowOffered(),
    prompt: () => activities.prompt(),
    touch: { label: { en: "Snow", fr: "Neige" }, className: "touch-snow" },
    isActive: () => activities.snowState().hand !== "empty",
    // The key packs, then throws; it has no separate stop.
    start: () => activities.pressSnowball(),
    stop: () => activities.pressSnowball(),
  };
}
