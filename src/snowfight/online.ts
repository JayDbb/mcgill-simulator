/**
 * The online snow fight switch (FEAT-307): one button to mute all fights, which is the way to opt out of being
 * hit. There is no invite and no join: while it is allowed, throwing a snowball at another player in the room
 * is the whole game, and the server decides every hit. Pure helpers plus a small DOM button.
 */
import type { Language } from "../features/registry.ts";
import { onlineStrings, type OnlineText } from "./strings.ts";

const MUTE_KEY = "mcgill.fightmute";

/** Mute-all-fights is remembered in this browser. */
export function loadFightMute(storage: Pick<Storage, "getItem"> | null | undefined): boolean {
  try { return storage?.getItem(MUTE_KEY) === "1"; } catch { return false; }
}
export function saveFightMute(storage: Pick<Storage, "setItem"> | null | undefined, on: boolean): void {
  try { storage?.setItem(MUTE_KEY, on ? "1" : "0"); } catch { /* ignore */ }
}

export interface FightSwitchState {
  /** Connected to a server that has online snow fights on. */
  available: boolean;
  muted: boolean;
  language: Language;
}

export interface FightSwitch {
  sync(state: FightSwitchState): void;
}

export function createFightSwitch(host: HTMLElement, onMute: (on: boolean) => void): FightSwitch {
  const button = document.createElement("button");
  button.type = "button";
  button.id = "snowfight-online";
  button.className = "sf-online-btn";
  button.hidden = true;
  let muted = false;
  let language: Language = "en";
  const t = (k: OnlineText): string => onlineStrings[k][language];
  button.addEventListener("click", () => onMute(!muted));
  host.append(button);
  return {
    sync(state) {
      muted = state.muted;
      language = state.language;
      button.textContent = muted ? t("unmuteAll") : t("muteAll");
      button.setAttribute("aria-pressed", muted ? "true" : "false");
      button.hidden = !state.available;
    },
  };
}
