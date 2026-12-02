/**
 * Which sound each tennis event makes. Pure: the voices are played by the ambient audio
 * (`AmbientAudio.play`), which makes no sound while muted.
 */
import type { Voice } from "../../audio/ambient.ts";
import type { GameEvent } from "./game.ts";

export type { Voice };

/** The sound of an event, louder and nearer for harder hits; null for silent events. */
export function voiceFor(event: GameEvent): Voice | null {
  switch (event.type) {
    case "hit":
      // A racket "pock": a short noise knock over a quickly falling tone.
      return { kind: "tone", frequency: 520 + event.power * 260, sweepTo: 180, seconds: 0.09, gain: 0.12 + event.power * 0.16 };
    case "bounce":
      return { kind: "tone", frequency: 220 + Math.min(1, event.speed / 12) * 90, sweepTo: 120, seconds: 0.06, gain: 0.04 + Math.min(0.12, event.speed * 0.01) };
    case "net":
      return { kind: "noise", frequency: 700, seconds: 0.12, gain: 0.16 };
    case "fence":
      return { kind: "noise", frequency: 1800, seconds: 0.2, gain: 0.12 };
    case "toss":
      return { kind: "noise", frequency: 2600, seconds: 0.05, gain: 0.05 };
    case "whiff":
      return { kind: "noise", frequency: 1200, seconds: 0.14, gain: 0.07 };
    case "fault":
      return { kind: "tone", frequency: 330, sweepTo: 262, seconds: 0.22, gain: 0.1 };
    case "point":
      return { kind: "tone", frequency: event.winner === 0 ? 660 : 392, sweepTo: event.winner === 0 ? 880 : 330, seconds: 0.28, gain: 0.1 };
    case "game":
    case "match":
      return event.winner === 0
        ? { kind: "tone", frequency: 784, sweepTo: 1175, seconds: 0.5, gain: 0.12 }
        : { kind: "tone", frequency: 330, sweepTo: 220, seconds: 0.5, gain: 0.1 };
  }
}
