/**
 * The snowman and the campus tour as registered features (FEAT-225). Same pattern as tennis and flight:
 * main.ts builds the two controllers and registers what this returns.
 */
import type { Feature } from "../features/registry.ts";
import type { Snowmen } from "./snowman.ts";
import { say } from "./snowman.ts";
import type { Tour } from "./tour.ts";
import { winterEnglish, winterFrench } from "./strings.ts";

const title = (key: "wfSnowman" | "wfDress" | "wfKnock" | "wfTour"): { en: string; fr: string } => ({ en: winterEnglish[key], fr: winterFrench[key] });

/** Roll and stack with the context action (E); dress and knock down from the menu or the touch button. Winter, on foot. */
export function snowmanFeatures(snowmen: Snowmen): Feature[] {
  const here = (): boolean => snowmen.nearPlayer() !== null;
  return [
    {
      id: "snowman",
      title: title("wfSnowman"),
      where: { season: ["winter"], onFoot: true },
      contextPriority: 3,
      prompt: () => snowmen.prompt(),
      touch: { label: { en: winterEnglish.touchSnowman, fr: winterFrench.touchSnowman } },
      isActive: () => snowmen.rolling() !== null,
      // The key rolls, then sets the ball down; the menu and the button do the same.
      start: () => snowmen.press(),
      stop: () => snowmen.press(),
      press: () => snowmen.press(),
      update: (dt, ctx) => snowmen.update(dt, ctx),
    },
    {
      id: "snowman-dress",
      title: title("wfDress"),
      where: { season: ["winter"], onFoot: true },
      available: () => snowmen.rolling() === null && here(),
      touch: { label: { en: winterEnglish.touchDress, fr: winterFrench.touchDress } },
      isActive: () => false,
      start: () => snowmen.dress(),
      stop: () => {},
    },
    {
      id: "snowman-knock",
      title: title("wfKnock"),
      where: { season: ["winter"], onFoot: true },
      available: () => snowmen.rolling() === null && here(),
      isActive: () => false,
      start: () => snowmen.knock(),
      stop: () => {},
    },
  ];
}

/** The tour: the menu (and a touch button) always offers it; the context action reads the card of the stop you stand at unless a snowball is being rolled. */
export function tourFeatures(tour: Tour, keyOf: () => string, rolling: () => boolean = () => false): Feature[] {
  let x = 0;
  let z = 0;
  return [
    {
      id: "campus-tour",
      title: title("wfTour"),
      blocksMovement: true,
      touch: { label: { en: winterEnglish.touchTour, fr: winterFrench.touchTour } },
      isActive: () => tour.isOpen(),
      start: () => tour.open(),
      stop: () => tour.close(),
      update: (_dt, ctx) => {
        x = ctx.x;
        z = ctx.z;
        if (ctx.inGame) tour.update(ctx.x, ctx.z, ctx.onFoot);
      },
    },
    {
      id: "campus-tour-here",
      title: title("wfTour"),
      where: { onFoot: true, near: () => tour.stopNear(x, z) !== null },
      unlisted: true,
      blocksMovement: true,
      // Above the snowman, so E at a stop reads about the stop; a ball being rolled keeps the key (a snowman standing close does not: reading the stop wins).
      contextPriority: 4,
      available: () => !rolling(),
      prompt: () => {
        const place = tour.stopNear(x, z);
        if (!place) return null;
        return say("tourHere", { interact: keyOf(), name: { en: winterEnglish[place.stop.title], fr: winterFrench[place.stop.title] } });
      },
      isActive: () => tour.isOpen(),
      start: () => tour.openHere(),
      stop: () => tour.close(),
    },
  ];
}
