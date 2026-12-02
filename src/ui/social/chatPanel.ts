/**
 * FEAT-302: nearby bubbles + campus chat UI (desktop + touch).
 * Network send is injected so WS gateway chat can land without rewriting this panel.
 */
import { CHAT_MAX_CHARS, dedupeChat, pushCampusLine, sanitizeChat } from "../../net/chatSanitize.ts";
import type { Locale } from "../locale.ts";

export type ChatScope = "nearby" | "campus";

export interface ChatSend {
  (scope: ChatScope, text: string): void | Promise<void>;
}

export interface ChatPanel {
  isOpen(): boolean;
  /** Open nearby (/) or campus (Enter) input. */
  open(scope: ChatScope): void;
  close(): void;
  /** Push a received line into the campus log / nearby bubble. */
  receive(scope: ChatScope, name: string, text: string, peerId?: number): void;
  setTouchChatVisible(visible: boolean): void;
}

export function mountChatPanel(locale: Locale, send: ChatSend, touchHost: HTMLElement = document.body): ChatPanel {
  const root = document.createElement("div");
  root.id = "chat-panel";
  root.hidden = true;
  const log = document.createElement("div");
  log.id = "chat-log";
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");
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
  root.append(log, form);
  document.body.append(root);
  touchHost.append(touch);

  let open = false;
  let scope: ChatScope = "campus";
  let lines: string[] = [];
  const recent: string[] = [];
  const bubbles = new Map<number, HTMLDivElement>();

  const renderLog = (): void => {
    log.replaceChildren(...lines.map((line) => {
      const p = document.createElement("p");
      p.textContent = line;
      return p;
    }));
    log.scrollTop = log.scrollHeight;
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
    receive(next, name, text, peerId) {
      const line = `${name}: ${text}`;
      if (next === "campus") {
        lines = pushCampusLine(lines, line);
        renderLog();
      } else if (peerId !== undefined) {
        let bubble = bubbles.get(peerId);
        if (!bubble) {
          bubble = document.createElement("div");
          bubble.className = "chat-bubble";
          document.body.append(bubble);
          bubbles.set(peerId, bubble);
        }
        bubble.textContent = text;
        bubble.hidden = false;
        window.setTimeout(() => {
          bubble!.hidden = true;
        }, 4000);
      }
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
    if (scope === "campus") {
      lines = pushCampusLine(lines, `You: ${clean.text}`);
      renderLog();
    }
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

  void locale;
  return panel;
}
