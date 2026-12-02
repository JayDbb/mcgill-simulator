/** Why a snow fight request or invite did not lead to a match. Plain words are the client's job. */
export type FightNote =
  | "refused"
  | "timeout"
  | "not-nearby"
  | "busy"
  | "unavailable"
  | "muted"
  | "arenas-full"
  | "match-full"
  | "no-match"
  | "no-open-match"
  | "in-match"
  | "not-in-match";
