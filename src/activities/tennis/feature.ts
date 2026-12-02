/**
 * Tennis as registered features (FEAT-221): a match and a practice rally, both offered on a court.
 * The context action (E) and the quick menu start and leave them; the swing key is its own action.
 */
import type { Feature } from "../../features/registry.ts";
import { blockLayout, courtAt } from "./court.ts";
import type { Tennis } from "./tennis.ts";

const LAYOUT = blockLayout();

export function tennisFeatures(tennis: Tennis): Feature[] {
  const onCourt = (x: number, z: number): boolean => courtAt(LAYOUT, x, z) !== null;
  return [
    {
      id: "tennis",
      title: { en: "Tennis", fr: "Tennis" },
      where: { onFoot: true, near: (ctx) => onCourt(ctx.x, ctx.z) },
      available: () => tennis.offered(),
      contextPriority: 5,
      bar: { icon: "tennis", key: "interact", hint: { en: "Stand on a court", fr: "Place-toi sur un court" } },
      prompt: () => tennis.prompt(),
      touch: { label: { en: "Tennis", fr: "Tennis" } },
      // Left mouse is the racket: hold to wind up, let go to swing (the same virtual key as the touch button).
      primary: { down: () => tennis.setSwingHeld(true), up: () => tennis.setSwingHeld(false) },
      isActive: () => tennis.active,
      start: () => tennis.start("match"),
      stop: () => tennis.stop(),
    },
    {
      id: "tennis-practice",
      title: { en: "Tennis practice", fr: "Entraînement de tennis" },
      where: { onFoot: true, near: (ctx) => onCourt(ctx.x, ctx.z) },
      available: () => tennis.offered(),
      touch: { label: { en: "Rally", fr: "Échange" } },
      // Shares the running game: the menu leaves it through "tennis".
      isActive: () => tennis.active && tennis.state()?.mode === "practice",
      start: () => tennis.start("practice"),
      stop: () => tennis.stop(),
    },
  ];
}
