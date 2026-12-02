/** Snow fight texts in both languages (the feature carries its own, as the other features do). */
import type { Bilingual } from "../features/registry.ts";

export type FightText = "title" | "note" | "touch" | "health" | "hits" | "snowed" | "easy" | "normal" | "difficulty" | "on" | "off" | "protected" | "best" | "under" | "hint" | "tip";

export const fightStrings: Record<FightText, Bilingual> = {
  title: { en: "Snow fight", fr: "Bataille de boules de neige" },
  note: {
    en: "Students throw snowballs back and yours can hit them. On in snowy weather; you can turn it off.",
    fr: "Les étudiants vous lancent des boules de neige et les vôtres peuvent les toucher. Active par temps de neige; vous pouvez la désactiver.",
  },
  touch: { en: "Fight", fr: "Combat" },
  health: { en: "Health", fr: "Santé" },
  hits: { en: "Hits", fr: "Touches" },
  snowed: { en: "Snowed under! Back up in a moment.", fr: "Enseveli sous la neige! Vous revenez dans un instant." },
  easy: { en: "Easy", fr: "Facile" },
  normal: { en: "Normal", fr: "Normal" },
  difficulty: { en: "Difficulty", fr: "Difficulté" },
  on: { en: "Snow fight on", fr: "Bataille activée" },
  off: { en: "Snow fight off", fr: "Bataille désactivée" },
  protected: { en: "Protected", fr: "Protégé" },
  best: { en: "Best streak", fr: "Meilleure série" },
  under: { en: "Snowed under", fr: "Ensevelissements" },
  tip: { en: "Snow fight: students will throw back. Click to throw.", fr: "Bataille de neige : les étudiants vont riposter. Cliquez pour lancer." },
  hint: { en: "Hold the left mouse button to pack a snowball, let go to throw.", fr: "Maintenez le bouton gauche pour former une boule, relâchez pour la lancer." },
};
