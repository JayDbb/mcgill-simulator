/**
 * The online snow fight panel (FEAT-307): invite someone nearby, answer an invite, join an open match, leave,
 * and mute all fights. Pure helpers (who is nearby, what a note says) plus a small DOM panel. The panel only
 * sends requests; whether a fight starts, where and on which team is the server's call.
 */
import type { Language } from "../features/registry.ts";
import type { FightNote } from "./notes.ts";
import { INVITE } from "./match.ts";
import { touchUi } from "../ui/touchHints.ts";
import { noteStrings, onlineStrings, type OnlineText } from "./strings.ts";

export interface NearbyPeer { id: number; name: string; x: number; z: number }

/** The closest other player within invite range, or null. Hidden and blocked players are not in `peers` at all. */
export function nearestInvitee(self: { x: number; z: number }, peers: readonly NearbyPeer[], range: number = INVITE.rangeM): NearbyPeer | null {
  let best: { peer: NearbyPeer; d: number } | null = null;
  for (const peer of peers) {
    const d = Math.hypot(peer.x - self.x, peer.z - self.z);
    if (d <= range && (!best || d < best.d)) best = { peer, d };
  }
  return best ? best.peer : null;
}

export function noteText(code: FightNote, language: Language): string {
  return noteStrings[code][language];
}

const MUTE_KEY = "mcgill.fightmute";

/** Mute-all-fights is remembered in this browser. */
export function loadFightMute(storage: Pick<Storage, "getItem"> | null | undefined): boolean {
  try { return storage?.getItem(MUTE_KEY) === "1"; } catch { return false; }
}
export function saveFightMute(storage: Pick<Storage, "setItem"> | null | undefined, on: boolean): void {
  try { storage?.setItem(MUTE_KEY, on ? "1" : "0"); } catch { /* ignore */ }
}

export interface OnlinePanelHooks {
  invite(): void;
  answer(from: number, yes: boolean): void;
  join(): void;
  leave(): void;
  mute(on: boolean): void;
}

export interface OnlinePanelState {
  /** Connected to a server that offers matches. */
  available: boolean;
  inMatch: boolean;
  /** "A" or "B" while in a match. */
  team: string | null;
  members: number;
  muted: boolean;
  language: Language;
}

export interface OnlinePanel {
  sync(state: OnlinePanelState): void;
  /** Someone invited this player. The card stays until answered, or `clearInvite`. */
  showInvite(from: number, name: string): void;
  clearInvite(): void;
  /** A short line for a few seconds. */
  note(text: string): void;
  /** Y and N answer a visible invite. Returns true when the key was used. */
  key(code: string): boolean;
}

function button(label: string, parent: HTMLElement, onClick: () => void): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "sf-online-btn";
  b.textContent = label;
  b.addEventListener("click", onClick);
  parent.append(b);
  return b;
}

export function createOnlinePanel(host: HTMLElement, hooks: OnlinePanelHooks): OnlinePanel {
  const box = document.createElement("div");
  box.id = "snowfight-online";
  box.hidden = true;
  box.setAttribute("role", "group");
  const line = document.createElement("div");
  line.className = "sf-online-line";
  line.setAttribute("role", "status");
  line.hidden = true;
  const card = document.createElement("div");
  card.className = "sf-online-card";
  card.hidden = true;
  const cardText = document.createElement("span");
  card.append(cardText);
  const row = document.createElement("div");
  row.className = "sf-online-row";
  box.append(line, card, row);
  host.append(box);

  let invite: { from: number; name: string } | null = null;
  let state: OnlinePanelState | null = null;
  let noteTimer: ReturnType<typeof setTimeout> | undefined;
  let inviteTimer: ReturnType<typeof setTimeout> | undefined;
  const t = (k: OnlineText): string => onlineStrings[k][state?.language ?? "en"];

  const accept = button("", card, () => answer(true));
  const decline = button("", card, () => answer(false));
  const inviteBtn = button("", row, () => hooks.invite());
  const joinBtn = button("", row, () => hooks.join());
  const leaveBtn = button("", row, () => hooks.leave());
  const muteBtn = button("", row, () => hooks.mute(!(state?.muted ?? false)));

  function answer(yes: boolean): void {
    if (!invite) return;
    hooks.answer(invite.from, yes);
    api.clearInvite();
  }

  function render(): void {
    if (!state) return;
    // No keyboard hints, and no Y and N keys, on a touch screen.
    accept.textContent = touchUi() ? t("accept") : `${t("accept")} (Y)`;
    decline.textContent = touchUi() ? t("decline") : `${t("decline")} (N)`;
    inviteBtn.textContent = t("invite");
    joinBtn.textContent = t("join");
    leaveBtn.textContent = t("leave");
    muteBtn.textContent = state.muted ? t("unmuteAll") : t("muteAll");
    inviteBtn.hidden = joinBtn.hidden = state.inMatch || state.muted;
    leaveBtn.hidden = !state.inMatch;
    if (invite) cardText.textContent = `${invite.name} ${t("invites")}`;
    card.hidden = !invite || state.muted;
    box.hidden = !state.available;
    box.dataset.match = state.inMatch ? (state.team ?? "") : "";
    if (state.inMatch) box.dataset.status = `${t("inMatch")} · ${t("team")} ${state.team ?? ""} · ${state.members}`;
    else delete box.dataset.status;
  }

  const api: OnlinePanel = {
    sync(next) {
      state = next;
      render();
    },
    showInvite(from, name) {
      invite = { from, name };
      // The server drops an unanswered invite after INVITE.timeoutMs: the card goes with it.
      clearTimeout(inviteTimer);
      inviteTimer = setTimeout(() => api.clearInvite(), INVITE.timeoutMs);
      render();
    },
    clearInvite() {
      clearTimeout(inviteTimer);
      invite = null;
      card.hidden = true;
    },
    note(text) {
      line.textContent = text;
      line.hidden = false;
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => { line.hidden = true; }, 4500);
    },
    key(code) {
      if (!invite || card.hidden || touchUi()) return false;
      if (code === "KeyY") { answer(true); return true; }
      if (code === "KeyN") { answer(false); return true; }
      return false;
    },
  };
  return api;
}
