/** Snow fight texts in both languages (the feature carries its own, as the other features do). */
import type { Bilingual } from "../features/registry.ts";

export type FightText = "title" | "note" | "touch" | "health" | "hits" | "snowed" | "easy" | "normal" | "difficulty" | "on" | "off" | "protected" | "best" | "under" | "hint" | "tip" | "tipTouch" | "lowHealth" | "knockedOut";

export const fightStrings: Record<FightText, Bilingual> = {
  title: { en: "Snow fight", fr: "Bataille de boules de neige" },
  note: {
    en: "Students throw snowballs back and yours can hit them. On in snowy weather; you can turn it off.",
    fr: "Les étudiants vous lancent des boules de neige et les vôtres peuvent les toucher. Active par temps de neige; vous pouvez la désactiver.",
  },
  touch: { en: "Fight", fr: "Combat" },
  health: { en: "Health", fr: "Santé" },
  hits: { en: "Hits", fr: "Touches" },
  snowed: { en: "Knocked out, snowed under! Back up in a moment.", fr: "K.-O., enseveli sous la neige! Vous revenez dans un instant." },
  lowHealth: { en: "Low health!", fr: "Santé faible!" },
  knockedOut: { en: "Knocked out!", fr: "K.-O.!" },
  easy: { en: "Easy", fr: "Facile" },
  normal: { en: "Normal", fr: "Normal" },
  difficulty: { en: "Difficulty", fr: "Difficulté" },
  on: { en: "Snow fight on", fr: "Bataille activée" },
  off: { en: "Snow fight off", fr: "Bataille désactivée" },
  protected: { en: "Protected", fr: "Protégé" },
  best: { en: "Best streak", fr: "Meilleure série" },
  under: { en: "Snowed under", fr: "Ensevelissements" },
  tip: { en: "Snow fight: students will throw back. Click to throw.", fr: "Bataille de neige : les étudiants vont riposter. Cliquez pour lancer." },
  tipTouch: { en: "Snow fight: students will throw back. Hold the Snow button to pack a snowball, let go to throw.", fr: "Bataille de neige : les étudiants vont riposter. Maintenez le bouton Neige pour former une boule, relâchez pour la lancer." },
  hint: { en: "Hold the left mouse button to pack a snowball, let go to throw.", fr: "Maintenez le bouton gauche pour former une boule, relâchez pour la lancer." },
};

export type OnlineText = "muteAll" | "unmuteAll";

/** Texts of the online mute switch (FEAT-307). */
export const onlineStrings: Record<OnlineText, Bilingual> = {
  muteAll: { en: "Mute snow fights", fr: "Couper les batailles de neige" },
  unmuteAll: { en: "Allow snow fights", fr: "Permettre les batailles de neige" },
};
