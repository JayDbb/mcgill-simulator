/**
 * Touch buttons for the emotes and photo mode, added to the game's touch controls. "Emote" opens a
 * small list of the emotes; each one is a labelled button. Shown only where they would work.
 */
import "./emotes.css";
import type { PhotoMode } from "../photo/photoMode.ts";
import type { Locale, Message } from "../ui/locale.ts";
import type { Emotes } from "./emotes.ts";
import type { EmoteKind } from "../render/character/emotePose.ts";

const LABELS: Record<EmoteKind, Message> = { wave: "emoteWave", cheer: "emoteCheer", sit: "emoteSit", angel: "emoteAngel" };

export function addEmoteButtons(
  root: HTMLElement,
  locale: Locale,
  emotes: Emotes,
  photo: PhotoMode,
  canAct: () => boolean,
  winter: () => boolean,
): { sync(): void } {
  // A click, not a pointerdown: these buttons hide themselves or the whole touch layer when pressed,
  // and a finger must not lose the element it is on mid-gesture. A click also serves the keyboard.
  const tap = (button: HTMLButtonElement, press: () => void): void => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      press();
    });
  };
  const make = (className: string, message: Message): HTMLButtonElement => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `touch-btn ${className}`;
    button.hidden = true;
    locale.setText(button, message);
    return button;
  };
  const camera = make("touch-photo", "touchPhoto");
  const emote = make("touch-emote", "touchEmote");
  emote.setAttribute("aria-haspopup", "true");
  emote.setAttribute("aria-expanded", "false");
  const menu = document.createElement("div");
  menu.className = "touch-emote-menu";
  menu.setAttribute("role", "group");
  locale.setLabel(menu, "emoteMenu");
  menu.hidden = true;
  const items = new Map<EmoteKind, HTMLButtonElement>();
  for (const kind of Object.keys(LABELS) as EmoteKind[]) {
    const item = make("touch-emote-item", LABELS[kind]);
    item.hidden = false;
    tap(item, () => {
      setMenu(false);
      emotes.press(kind);
    });
    items.set(kind, item);
    menu.append(item);
  }
  function setMenu(open: boolean): void {
    menu.hidden = !open;
    emote.setAttribute("aria-expanded", String(open));
  }
  tap(camera, () => {
    setMenu(false);
    photo.open();
  });
  tap(emote, () => setMenu(menu.hidden === true));
  root.append(camera, emote, menu);
  return {
    sync() {
      if (root.hidden) return;
      const free = canAct();
      camera.hidden = !free;
      emote.hidden = !free;
      if (!free && !menu.hidden) setMenu(false);
      items.get("angel")!.hidden = !winter();
      for (const [kind, item] of items) item.disabled = !emotes.offered(kind);
    },
  };
}
