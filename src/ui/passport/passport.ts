import { analytics } from "../../analytics/index.ts";
import type { Input } from "../../player/input.ts";
import type { WorldData } from "../../world/types.ts";
import { decorateIconButton } from "../icons.ts";
import type { Locale, Message } from "../locale.ts";
import { type Place } from "../wayfinding/places.ts";
import { campusPlaces } from "./campus.ts";
import { heroIds } from "./heroes.ts";
import { isHero, progress } from "./progress.ts";
import { stampMotif, stampSvg } from "./stamps.ts";
import { clearVisited, loadVisited, saveVisited, type StorageGetter } from "./store.ts";
import { VisitTracker, placeKey } from "./visits.ts";
import "./passport.css";

const TOAST_MS = 4000;
const MAX_STEP_SECONDS = 0.25;

function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

export interface PassportHost {
  hud: HTMLElement;
  world: WorldData;
  locale: Locale;
  input: Input;
  /** Called before the panel opens, e.g. to close other panels and release pointer lock. */
  beforeOpen?: () => void;
  /** Whether the key may act now (playing, no other panel). Defaults to always. */
  canAct?: () => boolean;
  /** Points the wayfinding marker at a place. */
  setWaypoint: (place: Place) => void;
  /** Test seam: where progress is kept. Defaults to localStorage. */
  storage?: StorageGetter;
}

/**
 * "Campus passport": a named place counts as visited after the player stays beside it for a couple of seconds.
 * Progress is kept in localStorage only and never sent anywhere.
 */
export class Passport {
  private readonly host: PassportHost;
  private readonly places: Place[];
  private readonly heroes = heroIds();
  private readonly tracker: VisitTracker;
  private readonly openButton: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly cover: HTMLElement;
  private readonly page: HTMLElement;
  private readonly title: HTMLElement;
  private readonly bar: HTMLProgressElement;
  private readonly barText: HTMLElement;
  private readonly noStorage: HTMLElement;
  private readonly body: HTMLElement;
  private readonly confirm: HTMLElement;
  private readonly confirmYes: HTMLButtonElement;
  private readonly resetButton: HTMLButtonElement;
  private readonly closeButton: HTMLButtonElement;
  private readonly toast: HTMLElement;
  private readonly keys: HTMLElement;
  private opened = false;
  private lastNow = -1;
  private toastUntil = 0;
  private labelText = "";
  private storageOk = true;
  private frames = 0;
  private revealTimer = 0;

  constructor(host: PassportHost) {
    this.host = host;
    this.places = campusPlaces(host.world, this.heroes);
    this.tracker = new VisitTracker(this.places, loadVisited(host.storage));
    const { locale } = host;

    this.openButton = make("button", { type: "button", id: "passport-open", className: "icon-btn" });
    this.openButton.setAttribute("aria-haspopup", "dialog");
    this.openButton.setAttribute("aria-expanded", "false");
    this.openButton.setAttribute("aria-label", locale.t("bindCampusPassport"));
    // Top-right tool strip; fall back to the wayfind column or the HUD root.
    const tools = host.hud.querySelector<HTMLElement>("#hud-tools");
    const wayfind = host.hud.querySelector<HTMLElement>("#wayfind");
    if (tools) tools.insertBefore(this.openButton, tools.querySelector("#settings-open"));
    else if (wayfind) wayfind.insertBefore(this.openButton, wayfind.querySelector("#wayfind-panel"));
    else host.hud.append(this.openButton);

    this.panel = make("div", { id: "passport-panel", className: "panel", hidden: true });
    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-modal", "true");
    this.panel.setAttribute("aria-labelledby", "passport-title");
    this.cover = make("div", { id: "passport-cover", className: "passport-cover" });
    const coverTitle = make("p", { className: "passport-cover-title" });
    locale.setText(coverTitle, "passportSubtitle");
    const coverHint = make("p", { className: "passport-cover-hint" });
    locale.setText(coverHint, "passportTitle");
    this.cover.append(coverTitle, coverHint);
    this.cover.addEventListener("click", () => this.reveal());
    this.page = make("div", { id: "passport-page", className: "passport-page" });
    this.title = make("h2", { id: "passport-title", tabIndex: -1 });
    locale.setText(this.title, "passportTitle");
    const subtitle = make("p", { id: "passport-subtitle", className: "passport-subtitle" });
    locale.setText(subtitle, "passportSubtitle");
    const progressBox = make("div");
    this.bar = make("progress", { id: "passport-bar" });
    locale.setLabel(this.bar, "passportProgressLabel");
    this.barText = make("p", { id: "passport-progress" });
    progressBox.append(this.bar, this.barText);
    const notes = make("div");
    const how = make("p", { id: "passport-how", className: "passport-small" });
    locale.setText(how, "passportHow");
    const privacy = make("p", { id: "passport-privacy", className: "passport-small" });
    locale.setText(privacy, "passportPrivacy");
    this.noStorage = make("p", { id: "passport-nostorage", className: "passport-small", hidden: true });
    locale.setText(this.noStorage, "passportNoStorage");
    this.keys = make("p", { className: "passport-small" });
    notes.append(how, privacy, this.noStorage, this.keys);
    this.body = make("div", { id: "passport-body" });
    this.confirm = make("div", { id: "passport-confirm", hidden: true });
    this.confirm.setAttribute("role", "alertdialog");
    this.confirm.setAttribute("aria-labelledby", "passport-confirm-text");
    const confirmText = make("p", { id: "passport-confirm-text" });
    locale.setText(confirmText, "passportResetAsk");
    const confirmButtons = make("div", { className: "passport-buttons" });
    this.confirmYes = make("button", { type: "button", id: "passport-confirm-yes" });
    locale.setText(this.confirmYes, "passportResetYes");
    const confirmNo = make("button", { type: "button", id: "passport-confirm-no" });
    locale.setText(confirmNo, "passportResetNo");
    confirmButtons.append(confirmNo, this.confirmYes);
    this.confirm.append(confirmText, confirmButtons);
    const buttons = make("div", { className: "passport-buttons" });
    this.resetButton = make("button", { type: "button", id: "passport-reset" });
    locale.setText(this.resetButton, "passportReset");
    this.closeButton = make("button", { type: "button", id: "passport-close" });
    locale.setText(this.closeButton, "passportClose");
    buttons.append(this.resetButton, this.closeButton);
    this.page.append(this.title, subtitle, progressBox, notes, this.body, this.confirm, buttons);
    this.panel.append(this.cover, this.page);

    this.toast = make("div", { id: "passport-toast", className: "panel", hidden: true });
    this.toast.setAttribute("role", "status");
    host.hud.append(this.panel);
    // The toast joins the other transient lines in one band, so none of them covers a panel.
    const stack = host.hud.querySelector<HTMLElement>("#toast-stack");
    if (stack) stack.prepend(this.toast);
    else host.hud.append(this.toast);

    this.openButton.addEventListener("click", () => this.toggle());
    this.closeButton.addEventListener("click", () => this.close());
    this.resetButton.addEventListener("click", () => this.askReset());
    confirmNo.addEventListener("click", () => this.hideConfirm(true));
    this.confirmYes.addEventListener("click", () => this.reset());
    this.body.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-key]");
      if (!button) return;
      const place = this.places.find((p) => placeKey(p) === button.dataset.key);
      if (!place) return;
      this.host.setWaypoint(place);
      this.close();
    });
    this.panel.addEventListener("keydown", (event) => {
      this.trapTab(event);
      // Typing in the dialog must not also drive the game (map, bike, walking).
      if (!this.isPassportKey(event.code)) event.stopPropagation();
    });
    // Capture, so Escape closes this panel and does not also open the settings.
    window.addEventListener(
      "keydown",
      (event) => {
        if (event.code === "Escape" && this.opened) {
          event.preventDefault();
          event.stopPropagation();
          if (!this.confirm.hidden) this.hideConfirm(true);
          else this.close();
          return;
        }
        if (!this.isPassportKey(event.code) || event.defaultPrevented || event.repeat) return;
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        const target = event.target;
        if (target instanceof HTMLElement && target.closest("input, select, textarea, [contenteditable]:not([contenteditable=false])")) return;
        if (this.opened || (host.canAct?.() ?? true)) {
          event.preventDefault();
          this.toggle();
        }
      },
      true,
    );
    window.addEventListener("pointerdown", (event) => {
      if (this.opened && !this.panel.contains(event.target as Node) && !this.openButton.contains(event.target as Node)) this.close();
    });
    this.refreshLabel(true);
    this.syncKeys();
  }

  isOpen(): boolean {
    return this.opened;
  }

  /** The key is the player's own `campusPassport` binding (remappable in Settings). */
  private isPassportKey(code: string): boolean {
    return this.host.input.getBindings().campusPassport.includes(code);
  }

  /** Shows the first bound key; nothing when the action has no key. */
  private syncKeys(): void {
    const code = this.host.input.getBindings().campusPassport[0];
    this.keys.textContent = code ? fill(this.host.locale.t("passportKeys"), { key: code.replace(/^(Key|Digit)/, "") }) : "";
  }

  open(): void {
    if (this.opened) return;
    this.host.beforeOpen?.();
    if (document.pointerLockElement) document.exitPointerLock();
    analytics.track("passport_opened", {});
    this.opened = true;
    this.panel.hidden = false;
    this.panel.classList.remove("is-open");
    this.openButton.setAttribute("aria-expanded", "true");
    this.hideConfirm(false);
    this.syncKeys();
    this.render();
    // Closed burgundy cover first; click or a short hold reveals the page.
    const reduce =
      document.documentElement.classList.contains("reduced-motion") ||
      (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
    window.clearTimeout(this.revealTimer);
    this.revealTimer = window.setTimeout(() => this.reveal(), reduce ? 500 : 320);
  }

  /** Flip/hide the cover and focus the passport page. */
  private reveal(): void {
    if (!this.opened || this.panel.classList.contains("is-open")) return;
    window.clearTimeout(this.revealTimer);
    this.revealTimer = 0;
    this.panel.classList.add("is-open");
    const reduce =
      document.documentElement.classList.contains("reduced-motion") ||
      (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (reduce) this.title.focus();
    else window.setTimeout(() => { if (this.opened) this.title.focus(); }, 220);
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    window.clearTimeout(this.revealTimer);
    this.revealTimer = 0;
    this.panel.classList.remove("is-open");
    this.panel.hidden = true;
    this.openButton.setAttribute("aria-expanded", "false");
    // A focused button would swallow the game keys (see Input), so hand focus back to the page.
    (document.activeElement as HTMLElement | null)?.blur();
  }

  toggle(): void {
    if (this.opened) this.close();
    else this.open();
  }

  /** Per frame: feet position and a monotonic clock in milliseconds. */
  update(x: number, z: number, nowMs: number): void {
    const dt = this.lastNow < 0 ? 0 : Math.min((nowMs - this.lastNow) / 1000, MAX_STEP_SECONDS);
    this.lastNow = nowMs;
    const fresh = this.tracker.update(x, z, dt);
    if (fresh.length > 0) {
      this.storageOk = saveVisited(this.tracker.visitedKeys(), this.host.storage);
      for (const place of fresh) {
        analytics.noteLandmarkDiscovered(placeKey(place));
        analytics.track("passport_stamp", { place_kind: place.kind });
      }
      const last = fresh[fresh.length - 1]!;
      this.showToast(fill(this.host.locale.t("passportToast"), { name: last.name, n: String(this.count()), total: String(this.places.length) }), nowMs);
      this.refreshLabel(true);
      if (this.opened) this.render();
    } else {
      this.refreshLabel(false);
    }
    if (!this.toast.hidden && nowMs >= this.toastUntil) this.toast.hidden = true;
  }

  private count(): number {
    return progress(this.places, new Set(this.tracker.visitedKeys()), this.heroes).count;
  }

  private showToast(text: string, nowMs: number): void {
    this.toast.textContent = text;
    this.toast.hidden = false;
    this.toastUntil = nowMs + TOAST_MS;
  }

  private refreshLabel(force: boolean): void {
    // (force: a visit or reset just changed the count.)
    // Language can change at any time; the label is cheap but not worth recomputing every frame.
    this.frames += 1;
    if (!force && this.frames % 30 !== 0) return;
    const n = this.count();
    const total = this.places.length;
    const text = fill(this.host.locale.t("passportOpen"), { n: String(n), total: String(total) });
    if (text === this.labelText) return;
    this.labelText = text;
    this.openButton.setAttribute("aria-label", text);
    this.openButton.title = text;
    decorateIconButton(this.openButton, "book", `${n}/${total}`);
  }

  private askReset(): void {
    this.confirm.hidden = false;
    this.resetButton.disabled = true;
    this.confirmYes.focus();
  }

  private hideConfirm(returnFocus: boolean): void {
    this.confirm.hidden = true;
    this.resetButton.disabled = false;
    if (returnFocus && this.opened) this.resetButton.focus();
  }

  private reset(): void {
    this.tracker.reset();
    clearVisited(this.host.storage);
    this.storageOk = true;
    this.hideConfirm(false);
    this.refreshLabel(true);
    this.render();
    this.showToast(this.host.locale.t("passportResetDone"), this.lastNow < 0 ? 0 : this.lastNow);
    this.title.focus();
  }

  private render(): void {
    const { locale } = this.host;
    const p = progress(this.places, new Set(this.tracker.visitedKeys()), this.heroes);
    this.bar.max = p.total;
    this.bar.value = p.count;
    this.barText.textContent = fill(locale.t("passportProgress"), { n: String(p.count), total: String(p.total) });
    this.noStorage.hidden = this.storageOk;
    const list = (places: Place[], heading: Message, visited: boolean): HTMLElement[] => {
      const h = make("h3", { textContent: fill(locale.t(heading), { n: String(places.length) }) });
      const ul = make("ul");
      for (const place of places) {
        const hero = isHero(place, this.heroes);
        const item = make("li", { className: `${visited ? "passport-done" : ""} ${hero ? "passport-hero" : ""}`.trim() });
        const motif = stampMotif(place.name, place.kind, hero);
        const stamp = make("div", { className: "passport-stamp" });
        stamp.setAttribute("aria-hidden", "true");
        stamp.innerHTML = stampSvg(motif, visited);
        const name = make("span", { textContent: place.name, className: "passport-name" });
        if (hero) name.append(make("span", { className: "passport-tag", textContent: locale.t("passportLandmark") }));
        item.append(stamp, name);
        if (!visited) {
          const go = make("button", { type: "button", textContent: locale.t("passportWaypoint") });
          go.dataset.key = placeKey(place);
          go.setAttribute("aria-label", fill(locale.t("passportWaypointFor"), { name: place.name }));
          item.append(go);
        }
        ul.append(item);
      }
      return [h, ul];
    };
    const nodes: HTMLElement[] = [];
    if (p.remaining.length > 0) nodes.push(...list(p.remaining, "passportRemaining", false));
    else nodes.push(make("p", { textContent: locale.t("passportAllVisited") }));
    if (p.visited.length > 0) nodes.push(...list(p.visited, "passportVisited", true));
    else nodes.push(make("p", { className: "passport-small", textContent: locale.t("passportNoneVisited") }));
    this.body.replaceChildren(...nodes);
  }

  /** Keeps Tab inside the open dialog. */
  private trapTab(event: KeyboardEvent): void {
    if (event.key !== "Tab") return;
    const items = [...this.panel.querySelectorAll<HTMLElement>("button:not([disabled]), [tabindex='0']")].filter((el) => el.offsetParent !== null);
    if (items.length === 0) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === this.title)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
