/**
 * FEAT-302: a transcript that stays up while playing, and a speech line over the speaker.
 * Network send is injected so the gateway can deliver the line without this panel knowing the socket.
 */
import { CHAT_MAX_CHARS, dedupeChat, pushCampusLine, sanitizeChat } from "../../net/chatSanitize.ts";
import type { Locale } from "../locale.ts";
import { touchUi } from "../touchHints.ts";

export type ChatScope = "nearby" | "campus";

export interface ChatSend {
  (scope: ChatScope, text: string): void | Promise<void>;
}

export interface ChatPanel {
  isOpen(): boolean;
  /** Open nearby (/) or campus (Enter) input. */
  open(scope: ChatScope): void;
  close(): void;
  /** Show the transcript during play. The composer stays closed until Enter or /. */
  setFeedVisible(visible: boolean): void;
  /** Push a received line into the transcript and raise a speech line for that peer. */
  receive(scope: ChatScope, name: string, text: string, peerId?: number): void;
  /** Skip the server echo of our own line. 0 until the room assigns an id. */
  setSelf(id: number): void;
  speakerIds(): number[];
  /** Pin a speech line to a screen point. Hidden while visible is false. */
  place(id: number, x: number, y: number, visible?: boolean): void;
  setTouchChatVisible(visible: boolean): void;
}

const SAY_MS = 4200;
/** Local speech, before the server has echoed it. */
const SELF_BUBBLE = 0;

export function mountChatPanel(locale: Locale, send: ChatSend, touchHost: HTMLElement = document.body): ChatPanel {
  const feed = document.createElement("div");
  feed.id = "chat-feed";
  feed.hidden = true;
  const hint = document.createElement("p");
  hint.id = "chat-hint";
  locale.setText(hint, touchUi() ? "chatHintTouch" : "chatHint");
  const log = document.createElement("div");
  log.id = "chat-log";
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");
  feed.append(hint, log);

  const root = document.createElement("div");
  root.id = "chat-panel";
  root.hidden = true;
  const form = document.createElement("form");
  form.id = "chat-form";
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = CHAT_MAX_CHARS;
  input.autocomplete = "off";
  input.spellcheck = true;
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Send";
  form.append(input, submit);
  const touch = document.createElement("button");
  touch.type = "button";
  touch.id = "chat-touch";
  touch.className = "touch-btn touch-chat";
  touch.hidden = true;
  touch.textContent = "Chat";
  root.append(form);
  document.body.append(feed, root);
  touchHost.append(touch);

  let open = false;
  let scope: ChatScope = "campus";
  let selfId = 0;
  let lines: string[] = [];
  const recent: string[] = [];
  const bubbles = new Map<number, HTMLDivElement>();
  const speaking = new Set<number>();
  const timers = new Map<number, number>();

  const renderLog = (): void => {
    log.replaceChildren(...lines.map((line) => {
      const p = document.createElement("p");
      p.textContent = line;
      return p;
    }));
    hint.hidden = lines.length > 0;
    log.hidden = lines.length === 0;
    log.scrollTop = log.scrollHeight;
  };

  const showBubble = (id: number, text: string): void => {
    let bubble = bubbles.get(id);
    if (!bubble) {
      bubble = document.createElement("div");
      bubble.className = "chat-bubble";
      document.body.append(bubble);
      bubbles.set(id, bubble);
    }
    const previous = timers.get(id);
    if (previous !== undefined) window.clearTimeout(previous);
    bubble.textContent = text;
    bubble.hidden = false;
    bubble.style.visibility = "hidden";
    bubble.classList.remove("is-saying");
    void bubble.offsetWidth;
    bubble.classList.add("is-saying");
    speaking.add(id);
    timers.set(id, window.setTimeout(() => {
      bubble!.hidden = true;
      bubble!.classList.remove("is-saying");
      speaking.delete(id);
      timers.delete(id);
    }, SAY_MS));
  };

  const panel: ChatPanel = {
    isOpen: () => open,
    open(next) {
      scope = next;
      open = true;
      root.hidden = false;
      input.focus();
    },
    close() {
      open = false;
      root.hidden = true;
      input.value = "";
    },
    setFeedVisible(visible) {
      feed.hidden = !visible;
    },
    setSelf(id) {
      selfId = id;
    },
    receive(_scope, name, text, peerId) {
      if (peerId !== undefined && selfId !== 0 && peerId === selfId) return;
      lines = pushCampusLine(lines, `${name}: ${text}`);
      renderLog();
      if (peerId !== undefined) showBubble(peerId, text);
    },
    speakerIds: () => [...speaking],
    place(id, x, y, visible = true) {
      const bubble = bubbles.get(id);
      if (!bubble || !speaking.has(id)) return;
      if (!visible) {
        bubble.style.visibility = "hidden";
        return;
      }
      bubble.style.visibility = "visible";
      // Keep the bubble inside the viewport horizontally; the label sits centred on x.
      const half = bubble.offsetWidth / 2;
      const margin = 8;
      const cx = half > 0 ? Math.min(Math.max(x, half + margin), window.innerWidth - half - margin) : x;
      bubble.style.transform = `translate(-50%, -140%) translate(${cx.toFixed(1)}px, ${y.toFixed(1)}px)`;
    },
    setTouchChatVisible(visible) {
      touch.hidden = !visible;
    },
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const clean = sanitizeChat(input.value);
    if (!clean.ok) return;
    const unique = dedupeChat(clean.text, recent);
    if (!unique.ok) return;
    recent.push(clean.text);
    if (recent.length > 20) recent.shift();
    void send(scope, clean.text);
    lines = pushCampusLine(lines, `You: ${clean.text}`);
    renderLog();
    showBubble(SELF_BUBBLE, clean.text);
    input.value = "";
    panel.close();
  });

  touch.addEventListener("click", () => panel.open("campus"));
  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;
    const target = event.target;
    if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]")) return;
    if (event.code === "Slash" && !event.shiftKey) {
      event.preventDefault();
      panel.open("nearby");
    } else if (event.code === "Enter" && !event.shiftKey) {
      // Avoid starting chat while a sheet owns focus elsewhere; callers gate play mode. Enter on a
      // focused button presses that button (keyboard users), it does not open the chat.
      if (!open && !(target instanceof HTMLElement && target.closest("button, a[href]"))) {
        event.preventDefault();
        panel.open("campus");
      }
    } else if (event.code === "Escape" && open) {
      event.preventDefault();
      panel.close();
    }
  });

  renderLog();
  return panel;
}
