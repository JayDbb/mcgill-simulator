/**
 * The snowman and the campus tour as registered features (FEAT-225). Same pattern as tennis and flight:
 * main.ts builds the two controllers and registers what this returns.
 */
import type { Feature } from "../features/registry.ts";
import type { Snowmen } from "./snowman.ts";
import type { Tour } from "./tour.ts";
import { winterEnglish, winterFrench } from "./strings.ts";

const title = (key: "wfSnowman" | "wfDress" | "wfKnock" | "wfTour"): { en: string; fr: string } => ({ en: winterEnglish[key], fr: winterFrench[key] });

/** Roll and stack with the context action (F); dress and knock down from the menu or the touch button. Winter, on foot. */
export function snowmanFeatures(snowmen: Snowmen): Feature[] {
  const here = (): boolean => snowmen.nearPlayer() !== null;
  return [
    {
      id: "snowman",
      title: title("wfSnowman"),
      where: { season: ["winter"], onFoot: true },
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
      // The context key (F) goes to the snowman only while a ball is rolling or an unfinished snowman is right here; snowball, sled, ski and tennis outrank it.
      id: "snowman-context",
      title: title("wfSnowman"),
      where: { season: ["winter"], onFoot: true },
      unlisted: true,
      contextPriority: 1,
      available: () => snowmen.rolling() !== null || snowmen.nearUnfinished(),
      isActive: () => snowmen.rolling() !== null,
      start: () => snowmen.press(),
      stop: () => snowmen.press(),
      press: () => snowmen.press(),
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

/**
 * The tour is off until the player turns it on (the top Tour button, the quick menu or the touch button): while off it
 * has no prompt, claims no key and draws nothing. The same entry turns it off again. Only the open card blocks movement.
 */
export function tourFeatures(tour: Tour): Feature[] {
  return [
    {
      id: "campus-tour",
      title: title("wfTour"),
      get blocksMovement(): boolean { return tour.isOpen(); },
      touch: { label: { en: winterEnglish.touchTour, fr: winterFrench.touchTour } },
      isActive: () => tour.isActive(),
      start: () => tour.activate(),
      stop: () => tour.deactivate(),
      update: (_dt, ctx) => {
        if (ctx.inGame) tour.update(ctx.x, ctx.z, ctx.onFoot);
      },
    },
  ];
}
