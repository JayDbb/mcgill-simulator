/** Snow fight texts in both languages (the feature carries its own, as the other features do). */
import type { Bilingual } from "../features/registry.ts";
import type { FightNote } from "./notes.ts";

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

export type OnlineText =
  | "invite" | "join" | "leave" | "muteAll" | "unmuteAll" | "accept" | "decline" | "invites" | "inMatch" | "back" | "noOne"
  | "sent" | "team";

/** Texts of the online invite and join panel, plain and friendly (FEAT-307). */
export const onlineStrings: Record<OnlineText, Bilingual> = {
  invite: { en: "Invite nearby", fr: "Inviter près de vous" },
  join: { en: "Join a fight", fr: "Joindre une bataille" },
  leave: { en: "Leave fight", fr: "Quitter la bataille" },
  muteAll: { en: "Mute fights", fr: "Couper les batailles" },
  unmuteAll: { en: "Allow fights", fr: "Permettre les batailles" },
  accept: { en: "Accept", fr: "Accepter" },
  decline: { en: "Decline", fr: "Refuser" },
  invites: { en: "invites you to a snow fight", fr: "vous invite à une bataille de boules de neige" },
  inMatch: { en: "Snow fight", fr: "Bataille de neige" },
  back: { en: "Back on campus", fr: "De retour sur le campus" },
  noOne: { en: "No one is close enough to invite", fr: "Personne n'est assez proche pour être invité" },
  sent: { en: "Invite sent", fr: "Invitation envoyée" },
  team: { en: "Team", fr: "Équipe" },
};

/** What a refused or failed request says, by the server's code. Never blames a person. */
export const noteStrings: Record<FightNote, Bilingual> = {
  refused: { en: "They are not up for a fight right now", fr: "Ils ne veulent pas de bataille pour le moment" },
  timeout: { en: "No answer, you are both free", fr: "Pas de réponse, vous êtes libres tous les deux" },
  "not-nearby": { en: "They are too far away", fr: "Ils sont trop loin" },
  busy: { en: "An invite is already waiting", fr: "Une invitation est déjà en attente" },
  unavailable: { en: "That player is not available", fr: "Ce joueur n'est pas disponible" },
  muted: { en: "Fights are muted, switch them on to play", fr: "Les batailles sont coupées; activez-les pour jouer" },
  "arenas-full": { en: "Every arena is busy, try again soon", fr: "Toutes les arènes sont occupées, réessayez bientôt" },
  "match-full": { en: "That fight is full", fr: "Cette bataille est complète" },
  "no-match": { en: "That fight is not open", fr: "Cette bataille n'est pas ouverte" },
  "no-open-match": { en: "No fight is open to join. Invite someone nearby", fr: "Aucune bataille à joindre. Invitez quelqu'un près de vous" },
  "in-match": { en: "Already in a fight", fr: "Déjà dans une bataille" },
  "not-in-match": { en: "You are not in a fight", fr: "Vous n'êtes pas dans une bataille" },
};
