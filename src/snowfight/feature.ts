/**
 * The Snow fight mode as registered features (FEAT-226): the switch (quick menu, touch button, and the action
 * bar slot through the registry) and, while it is on, the difficulty. On by default offline in snowy weather (owner decision 2026-12-02). Online the fight is always on (other players, no invite) and the mute switch is the opt out, so these two are offered offline only.
 */
import type { Feature } from "../features/registry.ts";
import type { SnowFight } from "./fight.ts";
import { fightStrings } from "./strings.ts";

/**
 * `snowAvailable` is whether there is snow to throw (the snowball's own rule); the switch is offered where there is,
 * and stays offered while the mode is on so it can always be turned off. On foot only.
 */
export function snowFightFeatures(fight: SnowFight, snowAvailable: () => boolean): Feature[] {
  const t = (key: "title" | "note" | "touch") => fightStrings[key];
  return [
    {
      id: "snowfight",
      title: t("title"),
      note: t("note"),
      where: { onFoot: true },
      available: () => !fight.inOnline() && (fight.isOn() || snowAvailable()),
      touch: { label: t("touch"), className: "touch-snowfight" },
      isActive: () => fight.isOn(),
      start: () => fight.choose(true),
      stop: () => fight.choose(false),
    },
    {
      id: "snowfight-level",
      get title() {
        const level = fight.difficulty === "easy" ? fightStrings.easy : fightStrings.normal;
        const word = fightStrings.difficulty;
        return { en: `${word.en}: ${level.en}`, fr: `${word.fr} : ${level.fr}` };
      },
      where: { onFoot: true },
      available: () => fight.isOn() && !fight.inOnline(),
      isActive: () => false,
      start: () => fight.setDifficulty(fight.difficulty === "easy" ? "normal" : "easy"),
      stop: () => {},
    },
  ];
}
