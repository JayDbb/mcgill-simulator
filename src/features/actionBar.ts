/**
 * The bottom action bar: a slim row that always shows what the keys do (key cap, pixel icon, short label), for
 * mouse and keyboard. Core slots (Move, Sprint, Jump, Use, Menu) are always there; context slots (bike, snowball,
 * sled, skis, tennis, fly, photo ...) appear when the registry says they work here, dimmed with the reason when
 * they do not. Every slot is a real button, so nothing needs a key. Touch keeps its round dock (touchDock.ts)
 * and hides this bar. The model (which slots, in what order) is actionBarModel.ts.
 */
import type { Input } from "../player/input.ts";
import type { Locale } from "../ui/locale.ts";
import "./actionBar.css";
import { barSlots, cameraSlotCount, CAMERA_PRIORITY, slotsSignature, type BarSlot } from "./actionBarModel.ts";
import { pixelIcon } from "./barIcons.ts";
import type { FeatureRegistry } from "./registry.ts";

export interface ActionBarHost {
  registry: FeatureRegistry;
  input: Input;
  locale: Locale;
  /** The HUD layer the bar joins. */
  hud: HTMLElement;
  /** Opens the quick menu. */
  openMenu(): void;
  /** True while the camera is in first person (the V slot is lit and reads "Third person"). */
  firstPerson(): boolean;
  /** Opens Settings on the Controls tab (the full key list). */
  openControls(): void;
}

export interface ActionBar {
  readonly element: HTMLElement;
  /** Redraws now (it also follows the registry by itself, a few times a second). */
  refresh(): void;
}

/** Context slots that fit: about five on a wide screen, three on a narrow one. */
export function maxContextSlots(width: number): number {
  return width >= 1500 ? 5 : 3;
}

const REFRESH_MS = 120;

export function mountActionBar(host: ActionBarHost): ActionBar {
  const { registry, input, locale } = host;
  const element = document.createElement("div");
  element.id = "action-bar";
  element.setAttribute("role", "toolbar");
  locale.setLabel(element, "barLabel");
  host.hud.append(element);

  const help = document.createElement("button");
  help.type = "button";
  help.id = "help-toggle";
  help.className = "bar-help";
  help.append(pixelIcon("help"));
  locale.setLabel(help, "helpToggle");
  help.title = locale.t("helpToggle");
  help.addEventListener("click", (event) => {
    host.openControls();
    if (event.detail > 0) help.blur();
  });

  /** A mouse click leaves the button focused, where Space would press it again instead of jumping: give focus back to the game. */
  const release = (event: MouseEvent, button: HTMLElement): void => {
    if (event.detail > 0) button.blur();
  };

  const press = (slot: BarSlot, button: HTMLButtonElement): void => {
    switch (slot.id) {
      case "sprint": {
        const down = (event: Event): void => { event.preventDefault(); input.setVirtualDown("sprint", true); };
        const up = (): void => input.setVirtualDown("sprint", false);
        button.addEventListener("pointerdown", down);
        for (const type of ["pointerup", "pointercancel", "pointerleave"]) button.addEventListener(type, up);
        return;
      }
      case "jump":
        button.addEventListener("pointerdown", (event) => {
          event.preventDefault();
          input.setVirtualDown("jump", true);
          input.triggerPress("jump");
        });
        for (const type of ["pointerup", "pointercancel", "pointerleave"]) button.addEventListener(type, () => input.setVirtualDown("jump", false));
        return;
      case "bike":
        button.addEventListener("click", (event) => {
          input.triggerPress("bike");
          release(event, button);
        });
        return;
      case "interact":
        button.addEventListener("click", (event) => {
          registry.contextAction();
          release(event, button);
        });
        return;
      case "camera":
      case "swapShoulder":
        // The same press the key makes, so the game's own guards (playing, no panel) apply.
        button.title = slot.full ?? slot.label;
        button.addEventListener("click", (event) => {
          input.triggerPress(slot.id as (typeof CAMERA_PRIORITY)[number]);
          release(event, button);
        });
        return;
      case "menu":
        button.id = "features-open";
        button.setAttribute("aria-haspopup", "dialog");
        button.addEventListener("click", (event) => {
          host.openMenu();
          release(event, button);
        });
        return;
      default:
        button.addEventListener("click", (event) => {
          if (button.getAttribute("aria-disabled") !== "true") registry.toggle(slot.id);
          release(event, button);
        });
    }
  };

  const draw = (slot: BarSlot): HTMLElement => {
    const aria = [slot.full ?? slot.label, slot.key ? `(${slot.key})` : "", slot.reason ? `: ${slot.reason}` : ""].filter(Boolean).join(" ");
    const cap = document.createElement("kbd");
    cap.className = "bar-key";
    cap.textContent = slot.key ?? "";
    cap.hidden = !slot.key;
    const mouse = document.createElement("span");
    mouse.className = "bar-mouse";
    mouse.setAttribute("aria-hidden", "true");
    mouse.append(document.createElement("i"));
    const label = document.createElement("span");
    label.className = "bar-label";
    label.textContent = slot.label;
    if (slot.id === "move") {
      // Moving is the keys (or the stick on touch): there is nothing to click.
      const box = document.createElement("div");
      box.className = "bar-slot";
      box.dataset.slot = slot.id;
      box.setAttribute("role", "img");
      box.setAttribute("aria-label", aria);
      box.append(cap, pixelIcon(slot.icon), label);
      return box;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "bar-slot";
    button.dataset.slot = slot.id;
    button.dataset.state = slot.state;
    button.dataset.kind = slot.kind;
    button.setAttribute("aria-label", aria);
    if (slot.state === "unavailable") button.setAttribute("aria-disabled", "true");
    if (slot.state === "active") button.setAttribute("aria-pressed", "true");
    button.append(slot.mouse ? mouse : cap, pixelIcon(slot.icon), label);
    if (slot.reason) {
      const tip = document.createElement("span");
      tip.className = "bar-tip";
      tip.setAttribute("aria-hidden", "true");
      tip.textContent = slot.reason;
      button.append(tip);
    }
    press(slot, button);
    return button;
  };

  let signature = "";
  const refresh = (): void => {
    const slots = barSlots(registry, input.getBindings(), { maxContext: maxContextSlots(innerWidth), cameraSlots: cameraSlotCount(innerWidth), firstPerson: host.firstPerson() });
    const next = slotsSignature(slots);
    if (next === signature) return;
    signature = next;
    // A button pressed with the mouse is being held (sprint); redrawing under it would drop the hold, so wait for the release.
    if (element.querySelector(":active")) {
      signature = "";
      return;
    }
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.slot : undefined;
    element.replaceChildren(...slots.map(draw), help);
    if (focused) element.querySelector<HTMLElement>(`[data-slot="${focused}"]`)?.focus({ preventScroll: true });
  };

  let last = 0;
  registry.onUpdate(() => {
    const now = performance.now();
    if (now - last < REFRESH_MS) return;
    last = now;
    refresh();
  });
  addEventListener("resize", () => { signature = ""; refresh(); });
  refresh();
  return { element, refresh };
}
