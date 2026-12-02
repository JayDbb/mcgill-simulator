/** The winter activities as registered features (FEAT-220); their keys (L, J) and touch buttons are unchanged. */
import type { Feature } from "../features/registry.ts";
import type { Activities } from "./activities.ts";
import { activityEnglish, activityFrench } from "./strings.ts";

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
    isActive: () => activities.sledState() !== null,
    start: () => activities.pressSled(),
    stop: () => activities.pressSled(),
  };
}

/** Put the skis on at a ski spot (downhill or cross-country), take them off again. E does the same; the key is 6 by default. */
export function skiFeature(activities: Activities): Feature {
  return {
    id: "ski",
    title: { en: "Skis", fr: "Skis" },
    action: "ski",
    where: { season: ["winter"] },
    // The spot, the season, the Campus Dash and the sled are all checked by the activity itself.
    available: () => activities.skiOffered(),
    contextPriority: 10,
    prompt: () => activities.prompt(),
    touch: { label: { en: "Skis", fr: "Skis" } },
    isActive: () => activities.skiState() !== null,
    start: () => activities.pressSki(),
    stop: () => activities.pressSki(),
  };
}

/** Pack a snowball, then throw it: a tap of the key packs and the next tap throws; the mouse holds to pack and lets go to throw. */
export function snowballFeature(activities: Activities): Feature {
  return {
    id: "snowball",
    title: { en: "Snowball", fr: "Boule de neige" },
    action: "snowball",
    // Snow to take: winter, snow weather or snow-covered ground (the activity checks it).
    where: { onFoot: true },
    available: () => activities.snowOffered(),
    prompt: () => activities.prompt(),
    touch: { label: { en: "Snow", fr: "Neige" }, className: "touch-snow" },
    isActive: () => activities.snowState().hand !== "empty",
    // The key packs, then throws; it has no separate stop.
    start: () => activities.pressSnowball(),
    stop: () => activities.pressSnowball(),
  };
}

/**
 * Offered on foot where there is no snow to take: says why snowballs do not work and sets snow weather and
 * winter in one click. The reason also shows in the HUD prompt for a few seconds after a try.
 */
export function makeSnowFeature(activities: Activities, makeItSnow: () => void): Feature {
  return {
    id: "make-snow",
    title: { en: activityEnglish.snowMake, fr: activityFrench.snowMake },
    note: { en: activityEnglish.snowNone, fr: activityFrench.snowNone },
    where: { onFoot: true },
    available: () => activities.snowMissing(),
    prompt: () => activities.snowHintLeft() > 0 ? { en: activityEnglish.snowNone, fr: activityFrench.snowNone } : null,
    isActive: () => false,
    start: makeItSnow,
    stop: () => {},
  };
}
