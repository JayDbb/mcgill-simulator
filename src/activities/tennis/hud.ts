/**
 * The tennis score board and the touch swing button (FEAT-221). Starting and leaving are the
 * registered features' own touch buttons (feature.ts).
 */
import type { Locale } from "../../ui/locale.ts";
import type { Tennis } from "./tennis.ts";
import "./tennis.css";

export interface TennisHud {
  /** Call every rendered frame. */
  sync(): void;
}

/** `stack` is the band for transient lines (the score joins it); `dock` holds the touch buttons, `touchRoot` is the layer that hides them. */
export function createTennisHud(stack: HTMLElement, touchRoot: HTMLElement, dock: HTMLElement, locale: Locale, tennis: Tennis): TennisHud {
  const board = document.createElement("div");
  board.id = "tennis-hud";
  board.hidden = true;
  board.setAttribute("role", "status");
  board.setAttribute("aria-label", locale.t("tennisBoard"));
  const score = document.createElement("div");
  score.className = "tennis-score";
  const games = document.createElement("div");
  games.className = "tennis-games";
  const call = document.createElement("div");
  call.className = "tennis-call";
  board.append(score, games, call);
  stack.prepend(board);

  const swing = document.createElement("button");
  swing.type = "button";
  swing.className = "touch-btn touch-tennis-swing";
  swing.hidden = true;
  locale.setText(swing, "touchSwing");
  // The dock places it (bottom right, never collapsed while a game is on), so it cannot sit on another control.
  swing.dataset.dockPrimary = "1";
  dock.append(swing);
  // Hold to wind up, let go to swing: the same as the key, through the virtual key.
  const input = tennis.inputOf();
  swing.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    try {
      swing.setPointerCapture(event.pointerId);
    } catch {
      // A synthetic pointer has nothing to capture; the button still works.
    }
    if (tennis.state()?.phase === "over") tennis.press();
    else input.setVirtualDown("tennis", true);
  });
  const lift = (): void => input.setVirtualDown("tennis", false);
  swing.addEventListener("pointerup", lift);
  swing.addEventListener("pointercancel", lift);
  swing.addEventListener("lostpointercapture", lift);

  let last = "";
  return {
    sync() {
      const b = tennis.board();
      const key = `${b.visible}|${b.score}|${b.games}|${b.call}`;
      if (key !== last) {
        last = key;
        board.hidden = !b.visible;
        score.textContent = b.score;
        games.textContent = b.games;
        call.textContent = b.call;
      }
      if (!touchRoot.hidden) swing.hidden = !tennis.active;
    },
  };
}
