/**
 * The quick menu (FEAT-220): one dialog that lists every feature available where the player stands,
 * with its direct key, for keyboard (Z), mouse (the Menu button) and touch (the Menu touch button).
 * It also registers the on-screen touch buttons the features declare. Escape or the menu key closes it.
 */
import type { Input } from "../player/input.ts";
import { FocusTrap } from "../ui/focusTrap.ts";
import type { Locale } from "../ui/locale.ts";
import "./menu.css";
import { keyLabel, menuEntries, menuKey } from "./menuModel.ts";
import type { Feature, FeatureRegistry } from "./registry.ts";

export interface FeatureMenuHost {
  registry: FeatureRegistry;
  input: Input;
  locale: Locale;
  /** The HUD layer the desktop button joins. */
  hud: HTMLElement;
  /** The touch controls' root, which the touch buttons join. */
  touchRoot: HTMLElement;
  /** Closes whatever else is open before the menu shows (the full map, Settings). */
  beforeOpen?(): void;
}

export interface FeatureMenu {
  isOpen(): boolean;
  open(): void;
  close(): void;
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

export function mountFeatureMenu(host: FeatureMenuHost): FeatureMenu {
  const { registry, input, locale } = host;
  let opened = false;
  /** The button that opened the menu by keyboard or tap, which gets focus back; null hands focus to the page. */
  let opener: HTMLElement | null = null;

  const backdrop = make("div", { id: "features-menu", className: "sheet", hidden: true });
  backdrop.setAttribute("inert", "");
  const dialog = make("div", { id: "features-dialog", className: "panel" });
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", "features-title");
  const heading = make("h2", { id: "features-title" });
  locale.setText(heading, "menuTitle");
  const list = make("ul", { id: "features-list" });
  const empty = make("p", { id: "features-empty" });
  locale.setText(empty, "menuEmpty");
  const hint = make("p", { id: "features-hint", className: "features-small" });
  locale.setText(hint, "menuHint");
  const closeButton = make("button", { type: "button", id: "features-close" });
  locale.setText(closeButton, "menuClose");
  dialog.append(heading, list, empty, hint, closeButton);
  backdrop.append(dialog);
  document.body.append(backdrop);
  const trap = new FocusTrap(backdrop);

  const buttons = (): HTMLButtonElement[] => [...list.querySelectorAll<HTMLButtonElement>("button")];

  const render = (): void => {
    const entries = menuEntries(registry, input.getBindings());
    list.replaceChildren(
      ...entries.map((entry) => {
        const item = make("li");
        const button = make("button", { type: "button", className: "features-item" });
        button.dataset.feature = entry.id;
        if (entry.waiting) {
          button.disabled = true;
          button.setAttribute("aria-disabled", "true");
        }
        const name = make("span", { className: "features-name", textContent: entry.title });
        button.append(name);
        if (entry.note) name.append(make("small", { className: "features-note", textContent: entry.note }));
        if (entry.active) button.append(make("span", { className: "features-state", textContent: locale.t("menuRunning") }));
        if (entry.waiting) button.append(make("span", { className: "features-state", textContent: locale.t("menuLoading") }));
        button.append(make("kbd", { className: "features-key", textContent: entry.key ?? locale.t("menuNoKey") }));
        button.addEventListener("click", () => choose(entry.id));
        item.append(button);
        return item;
      }),
    );
    empty.hidden = entries.length > 0;
    list.hidden = entries.length === 0;
  };

  const release = (): void => {
    const back = opener;
    opener = null;
    if (back && back.isConnected) back.focus();
    else (document.activeElement as HTMLElement | null)?.blur();
  };

  const open = (): void => {
    if (opened || !registry.context().playing) return;
    host.beforeOpen?.();
    if (document.pointerLockElement) document.exitPointerLock();
    const focused = document.activeElement;
    opener = focused instanceof HTMLButtonElement && focused.matches(":focus-visible") ? focused : null;
    render();
    opened = true;
    backdrop.hidden = false;
    trap.activate();
    (buttons()[0] ?? closeButton).focus();
  };

  const close = (): void => {
    if (!opened) return;
    opened = false;
    backdrop.hidden = true;
    trap.deactivate();
    release();
  };

  const choose = (id: string): void => {
    close();
    registry.toggle(id);
  };

  // The menu is itself a feature that blocks the game while open, so main.ts needs no special case.
  registry.register({
    id: "menu",
    title: { en: "Quick menu", fr: "Menu rapide" },
    action: "menu",
    unlisted: true,
    blocksMovement: true,
    isActive: () => opened,
    start: open,
    stop: close,
    press: () => (opened ? close() : open()),
  });

  // Escape and the menu key close it wherever focus is; this runs before the game's own handlers.
  window.addEventListener("keydown", (event) => {
    if (!opened || event.metaKey || event.ctrlKey || event.altKey) return;
    const items = buttons();
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const result = menuKey(event.code, index, items.length, input.getBindings().menu);
    if (result.kind === "none") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (result.kind === "close") close();
    else items[result.index]?.focus();
  }, true);
  // Enter on one of our buttons must press it, not open the campus chat, which listens on window.
  backdrop.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target instanceof HTMLButtonElement) event.stopPropagation();
  });
  backdrop.addEventListener("pointerdown", (event) => {
    if (event.target === backdrop) close();
  });
  closeButton.addEventListener("click", close);
  input.onPress("menu", () => {
    if (!opened) open();
  });

  // Desktop and touch buttons that open it.
  const desktop = make("button", { type: "button", id: "features-open", className: "panel" });
  locale.setText(desktop, "menuOpen");
  locale.setLabel(desktop, "menuOpenLabel");
  desktop.setAttribute("aria-haspopup", "dialog");
  const touch = make("button", { type: "button", className: "touch-btn touch-menu" });
  touch.dataset.dockPrimary = "1";
  locale.setText(touch, "touchMenu");
  locale.setLabel(touch, "menuOpenLabel");
  desktop.addEventListener("click", open);
  // A click, not a pointerdown: the dialog opens under the finger, and the click that follows the touch would
  // otherwise land on its first entry and start that feature.
  touch.addEventListener("click", (event) => {
    event.preventDefault();
    open();
  });
  // Keep Map / Passport / Settings as the quiet top-right triad (ART-119.3); Menu sits with Controls.
  const helpWrap = host.hud.querySelector<HTMLElement>("#help-wrap");
  if (helpWrap) helpWrap.prepend(desktop);
  else host.hud.append(desktop);
  host.touchRoot.append(touch);
  const syncKeyTitle = (): void => {
    const key = keyLabel(input.getBindings().menu[0]);
    desktop.title = key ? `${locale.t("menuOpenLabel")} (${key})` : locale.t("menuOpenLabel");
  };
  syncKeyTitle();

  // Touch buttons the features declare: made when first seen, shown while they would work.
  const made = new Map<string, HTMLButtonElement>();
  const makeButton = (feature: Feature): HTMLButtonElement => {
    const button = make("button", { type: "button", className: `touch-btn ${feature.touch?.className ?? `touch-${feature.id}`}` });
    button.hidden = true;
    // A click for the same reason: a feature that opens a panel must not get the tap's own click.
    // A held button: the finger down packs, up throws (a keyboard activation, with no pointer, still taps).
    let holding = false;
    if (feature.touch?.hold && feature.primary) {
      const primary = feature.primary;
      button.addEventListener("pointerdown", (event) => {
        if (holding || !registry.isAvailable(feature, { ...registry.context(), playing: registry.context().inGame })) return;
        event.preventDefault();
        holding = true;
        primary.down();
      });
      const up = (): void => {
        if (!holding) return;
        holding = false;
        primary.up();
      };
      button.addEventListener("pointerup", up);
      button.addEventListener("pointercancel", up);
      button.addEventListener("pointerleave", up);
    }
    button.addEventListener("click", (event) => {
      event.preventDefault();
      if (feature.touch?.hold && feature.primary && event.detail > 0) return;
      registry.toggle(feature.id);
    });
    host.touchRoot.append(button);
    return button;
  };
  registry.onUpdate((ctx) => {
    syncKeyTitle();
    if (host.touchRoot.closest("[hidden]")) return;
    for (const feature of registry.all()) {
      if (!feature.touch) continue;
      let button = made.get(feature.id);
      if (!button) {
        button = makeButton(feature);
        made.set(feature.id, button);
      }
      const label = registry.text(feature.touch.label);
      if (button.textContent !== label) button.textContent = label;
      // Shown as long as the game is on, even under a panel, as the sled and snowball buttons always were.
      button.dataset.dockPinned = feature.isActive() ? "1" : "0";
      button.hidden = !(feature.isActive() || registry.isAvailable(feature, { ...ctx, playing: ctx.inGame }));
    }
  });

  return { isOpen: () => opened, open, close };
}
