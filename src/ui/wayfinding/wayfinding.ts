import type { Action, Input } from "../../player/input.ts";
import type { WorldData } from "../../world/types.ts";
import type { Locale, Message } from "../locale.ts";
import { arrived, bearingTo, distanceToPlace, formatDistance, relativeBearing } from "./navigation.ts";
import { buildPlaces, filterPlaces, type Place } from "./places.ts";
import "./wayfinding.css";

const MAX_RESULTS = 8;
const ARRIVAL_SHOWN_MS = 7000;

function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

function keyName(code: string | undefined): string {
  if (!code) return "?";
  return code.replace(/^Key/, "").replace(/^Digit/, "");
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

export interface WayfindingHost {
  hud: HTMLElement;
  world: WorldData;
  locale: Locale;
  input: Input;
  /** Called before the search opens, e.g. to release pointer lock. */
  beforeOpen?: () => void;
  /** Whether the keys may act now (playing, no other panel). Defaults to always. */
  canAct?: () => boolean;
}

/**
 * "Find a building": a combobox over the named buildings and areas in the pack, and a straight-line waypoint with a
 * HUD arrow. It does not route; the wording says so.
 */
export class Wayfinding {
  private readonly places: Place[];
  private readonly host: WayfindingHost;
  private readonly openButton: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly input: HTMLInputElement;
  private readonly list: HTMLUListElement;
  private readonly count: HTMLElement;
  private readonly none: HTMLElement;
  private readonly guide: HTMLElement;
  private readonly arrow: SVGElement;
  private readonly guideText: HTMLElement;
  private readonly status: HTMLElement;
  private readonly keys: HTMLElement;
  private results: Place[] = [];
  private active = -1;
  private current: Place | null = null;
  private heading = 0;
  private lastText = "";
  private statusUntil = 0;
  private statusMessage: { key: Message; name: string } | null = null;
  private opened = false;
  private onChange: ((place: Place | null) => void) | null = null;

  constructor(host: WayfindingHost) {
    this.host = host;
    this.places = buildPlaces(host.world);
    const { locale } = host;

    const root = make("div", { id: "wayfind" });
    this.openButton = make("button", { type: "button", id: "wayfind-open", className: "panel" });
    this.openButton.setAttribute("aria-haspopup", "dialog");
    this.openButton.setAttribute("aria-expanded", "false");
    locale.setText(this.openButton, "wayfindOpen");

    this.panel = make("div", { id: "wayfind-panel", className: "panel", hidden: true });
    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-labelledby", "wayfind-title");
    const title = make("h2", { id: "wayfind-title" });
    locale.setText(title, "wayfindTitle");
    const label = make("label", { htmlFor: "wayfind-query" });
    locale.setText(label, "wayfindLabel");
    this.input = make("input", { id: "wayfind-query", type: "text", autocomplete: "off", spellcheck: false });
    this.input.setAttribute("role", "combobox");
    this.input.setAttribute("aria-autocomplete", "list");
    this.input.setAttribute("aria-expanded", "false");
    this.input.setAttribute("aria-controls", "wayfind-list");
    this.input.setAttribute("aria-describedby", "wayfind-help wayfind-note");
    this.list = make("ul", { id: "wayfind-list" });
    this.list.setAttribute("role", "listbox");
    this.list.hidden = true;
    locale.setLabel(this.list, "wayfindLabel");
    this.none = make("p", { id: "wayfind-none", hidden: true });
    locale.setText(this.none, "wayfindNone");
    this.count = make("p", { id: "wayfind-count", className: "wayfind-hidden" });
    this.count.setAttribute("role", "status");
    const help = make("p", { id: "wayfind-help", className: "wayfind-small" });
    locale.setText(help, "wayfindHelp");
    const note = make("p", { id: "wayfind-note", className: "wayfind-small" });
    locale.setText(note, "wayfindNote");
    const buttons = make("div", { className: "wayfind-buttons" });
    const clear = make("button", { type: "button", id: "wayfind-clear-panel" });
    locale.setText(clear, "wayfindClear");
    const close = make("button", { type: "button", id: "wayfind-close" });
    locale.setText(close, "wayfindClose");
    buttons.append(clear, close);
    this.panel.append(title, label, this.input, this.list, this.none, this.count, help, note, buttons);

    this.guide = make("div", { id: "wayfind-guide", className: "panel", hidden: true });
    this.guide.setAttribute("role", "group");
    locale.setLabel(this.guide, "wayfindGuide");
    this.arrow = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.arrow.setAttribute("viewBox", "-20 -20 40 40");
    this.arrow.setAttribute("aria-hidden", "true");
    this.arrow.setAttribute("id", "wayfind-arrow");
    this.arrow.innerHTML = '<path d="M0 -17 L13 14 L0 8 L-13 14 Z" />';
    this.guideText = make("span", { id: "wayfind-text" });
    const clearGuide = make("button", { type: "button", id: "wayfind-clear" });
    locale.setText(clearGuide, "wayfindClear");
    this.keys = make("span", { id: "wayfind-keys", className: "wayfind-small" });
    this.guide.append(this.arrow, this.guideText, clearGuide, this.keys);

    this.status = make("div", { id: "wayfind-status", className: "panel", hidden: true });
    this.status.setAttribute("role", "status");

    root.append(this.openButton, this.panel, this.guide, this.status);
    host.hud.append(root);

    this.openButton.addEventListener("click", () => (this.opened ? this.close() : this.open()));
    close.addEventListener("click", () => this.close());
    // A focused button would swallow the game keys (see Input), so hand focus back to the page.
    const clearAndRelease = (): void => {
      this.clear();
      (document.activeElement as HTMLElement | null)?.blur();
    };
    clear.addEventListener("click", clearAndRelease);
    clearGuide.addEventListener("click", clearAndRelease);
    this.input.addEventListener("input", () => this.refresh());
    this.input.addEventListener("keydown", (event) => this.onInputKey(event));
    this.panel.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      this.close();
    });
    this.list.addEventListener("mousedown", (event) => event.preventDefault());
    this.list.addEventListener("click", (event) => {
      const option = (event.target as HTMLElement).closest<HTMLElement>("[role=option]");
      if (!option) return;
      const place = this.results[Number(option.dataset.index)];
      if (place) this.choose(place);
    });
    window.addEventListener("pointerdown", (event) => {
      if (this.opened && !root.contains(event.target as Node)) this.close();
    });
    host.input.onPress("findPlace", () => {
      if (host.canAct?.() ?? true) this.toggle();
    });
    host.input.onPress("clearWaypoint", () => {
      if (host.canAct?.() ?? true) this.clear();
    });
    this.syncKeys();
  }

  /** Called whenever the waypoint is set or cleared. */
  onWaypointChange(handler: (place: Place | null) => void): void {
    this.onChange = handler;
  }

  isOpen(): boolean {
    return this.opened;
  }

  waypoint(): Place | null {
    return this.current;
  }

  /** The key and button shown follow the player's own bindings. */
  syncKeys(): void {
    const bindings = this.host.input.getBindings();
    const first = (action: Action): string => keyName(bindings[action][0]);
    this.keys.textContent = fill(this.host.locale.t("wayfindKeys"), { find: first("findPlace"), clear: first("clearWaypoint") });
  }

  open(): void {
    if (this.opened) return;
    this.host.beforeOpen?.();
    this.opened = true;
    this.panel.hidden = false;
    this.openButton.setAttribute("aria-expanded", "true");
    this.syncKeys();
    this.input.value = "";
    this.refresh();
    this.input.focus();
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.panel.hidden = true;
    this.openButton.setAttribute("aria-expanded", "false");
    (document.activeElement as HTMLElement | null)?.blur();
  }

  toggle(): void {
    if (this.opened) this.close();
    else this.open();
  }

  set(place: Place, nowMs = performance.now()): void {
    this.current = place;
    this.lastText = "";
    this.announce("wayfindSet", place.name, nowMs);
    this.onChange?.(place);
  }

  clear(): void {
    if (!this.current) return;
    this.current = null;
    this.guide.hidden = true;
    this.lastText = "";
    this.onChange?.(null);
  }

  /** Per frame: feet position, and the heading the arrow is measured from (usually the camera's). */
  update(x: number, z: number, heading: number, nowMs: number): void {
    this.heading = heading;
    const place = this.current;
    if (place) {
      if (arrived(place, x, z)) {
        this.current = null;
        this.guide.hidden = true;
        this.announce("wayfindArrived", place.name, nowMs);
        this.onChange?.(null);
      } else {
        this.guide.hidden = false;
        const distance = distanceToPlace(place, x, z);
        const rel = relativeBearing(bearingTo(x, z, place.x, place.z), heading);
        this.arrow.style.transform = `rotate(${rel.toFixed(3)}rad)`;
        const side: Message =
          Math.abs(rel) < Math.PI / 4 ? "wayfindAhead" : Math.abs(rel) > (3 * Math.PI) / 4 ? "wayfindBehind" : rel > 0 ? "wayfindRight" : "wayfindLeft";
        const text = fill(this.host.locale.t(side), { name: place.name, distance: formatDistance(distance) });
        if (text !== this.lastText) {
          this.lastText = text;
          this.guideText.textContent = text;
          this.syncKeys();
        }
      }
    }
    if (this.statusMessage) {
      if (nowMs >= this.statusUntil) {
        this.statusMessage = null;
        this.status.hidden = true;
      } else {
        const text = fill(this.host.locale.t(this.statusMessage.key), { name: this.statusMessage.name });
        if (this.status.textContent !== text) this.status.textContent = text;
      }
    }
  }

  /** Last heading passed to `update`, for tests and screenshots. */
  currentHeading(): number {
    return this.heading;
  }

  private announce(key: Message, name: string, nowMs: number): void {
    this.statusMessage = { key, name };
    this.statusUntil = nowMs + (key === "wayfindArrived" ? ARRIVAL_SHOWN_MS : 2500);
    this.status.hidden = false;
    this.status.textContent = fill(this.host.locale.t(key), { name });
  }

  private choose(place: Place): void {
    this.set(place);
    this.close();
  }

  private refresh(): void {
    this.results = filterPlaces(this.places, this.input.value, MAX_RESULTS);
    this.active = this.results.length > 0 ? 0 : -1;
    const { locale } = this.host;
    this.list.replaceChildren(
      ...this.results.map((place, index) => {
        const item = make("li", { id: `wayfind-option-${index}` });
        item.setAttribute("role", "option");
        item.dataset.index = String(index);
        const name = make("span", { textContent: place.name });
        const kind = make("small", { textContent: locale.t(place.kind === "building" ? "wayfindBuilding" : "wayfindArea") });
        item.append(name, kind);
        return item;
      }),
    );
    const showList = this.results.length > 0;
    this.list.hidden = !showList;
    this.input.setAttribute("aria-expanded", String(showList));
    this.none.hidden = showList || this.input.value.trim() === "";
    this.count.textContent = showList ? fill(locale.t("wayfindCount"), { n: String(this.results.length) }) : "";
    this.highlight();
  }

  private highlight(): void {
    this.list.querySelectorAll("[role=option]").forEach((option, index) => {
      option.setAttribute("aria-selected", String(index === this.active));
    });
    if (this.active >= 0) {
      this.input.setAttribute("aria-activedescendant", `wayfind-option-${this.active}`);
      this.list.children[this.active]?.scrollIntoView({ block: "nearest" });
    } else {
      this.input.removeAttribute("aria-activedescendant");
    }
  }

  private onInputKey(event: KeyboardEvent): void {
    const n = this.results.length;
    if (event.key === "ArrowDown" && n > 0) {
      event.preventDefault();
      this.active = (this.active + 1) % n;
      this.highlight();
    } else if (event.key === "ArrowUp" && n > 0) {
      event.preventDefault();
      this.active = (this.active - 1 + n) % n;
      this.highlight();
    } else if (event.key === "Enter") {
      event.preventDefault();
      const place = this.results[this.active];
      if (place) this.choose(place);
    }
  }
}
