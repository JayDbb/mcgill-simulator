/**
 * The campus tour card (FEAT-225): an overview of the stops with the progress, and one short card per stop
 * that opens when the player reaches it. The next stop is shown with the existing wayfinding marker
 * (src/ui/wayfinding/): this class only sets that waypoint, it draws no marker of its own.
 */
import { FocusTrap } from "../ui/focusTrap.ts";
import type { Locale } from "../ui/locale.ts";
import { arrived, distanceToPlace, ARRIVE_METRES } from "../ui/wayfinding/navigation.ts";
import type { Place } from "../ui/wayfinding/places.ts";
import type { StorageGetter } from "../ui/passport/store.ts";
import type { WorldData } from "../world/types.ts";
import { browserStorage, loadTour, saveTour } from "./store.ts";
import { arriveAt, freshTour, hasVisited, nextStop, startTour, tourPlaces, type TourPlace, type TourProgress } from "./tourLogic.ts";
import "./winterfun.css";
import { touchProse } from "../ui/touchHints.ts";

export interface TourHost {
  world: WorldData;
  locale: Locale;
  /** Shows the wayfinding marker at a place (null clears it). */
  setWaypoint(place: Place | null): void;
  /** Id of the place the marker points at now, so the tour only clears its own. */
  waypointId(): string | undefined;
  /** Closes whatever else is open before the card shows. */
  beforeOpen?(): void;
  storage?: StorageGetter;
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

function fill(text: string, values: Record<string, string>): string {
  return touchProse(text).replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

export class Tour {
  private readonly host: TourHost;
  private readonly places: TourPlace[];
  private progress: TourProgress;
  private opened = false;
  /** The tour is off until the player turns it on (the top button or the quick menu): nothing shows or listens while it is off. */
  private active = false;
  /** What the open card shows, so it can be drawn again when the language changes. */
  private view: { kind: "overview" } | { kind: "stop"; place: TourPlace } = { kind: "overview" };
  private lang: string;
  private readonly backdrop: HTMLElement;
  private readonly head: HTMLElement;
  private readonly title: HTMLElement;
  private readonly text: HTMLElement;
  private readonly list: HTMLOListElement;
  private readonly footer: HTMLElement;
  private readonly primary: HTMLButtonElement;
  private readonly secondary: HTMLButtonElement;
  private readonly closeButton: HTMLButtonElement;
  private readonly trap: FocusTrap;
  private onPrimary: () => void = () => {};
  private onSecondary: () => void = () => {};

  constructor(host: TourHost) {
    this.host = host;
    this.places = tourPlaces(host.world);
    this.progress = loadTour(host.storage ?? browserStorage, this.places.map((place) => place.stop));
    const { locale } = host;
    this.lang = locale.lang();

    this.backdrop = make("div", { id: "tour", className: "sheet", hidden: true });
    this.backdrop.setAttribute("inert", "");
    const card = make("div", { id: "tour-card", className: "panel" });
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "tour-title");
    this.head = make("p", { id: "tour-progress", className: "tour-small" });
    this.title = make("h2", { id: "tour-title" });
    this.text = make("p", { id: "tour-text" });
    this.list = make("ol", { id: "tour-list" });
    this.footer = make("p", { id: "tour-footer", className: "tour-small" });
    locale.setText(this.footer, "tourFooter");
    this.primary = make("button", { type: "button", id: "tour-primary" });
    this.secondary = make("button", { type: "button", id: "tour-secondary" });
    this.closeButton = make("button", { type: "button", id: "tour-close" });
    locale.setText(this.closeButton, "tourClose");
    const buttons = make("div", { className: "tour-buttons" });
    buttons.append(this.primary, this.secondary, this.closeButton);
    card.append(this.head, this.title, this.text, this.list, this.footer, buttons);
    this.backdrop.append(card);
    document.body.append(this.backdrop);
    this.trap = new FocusTrap(this.backdrop);

    this.primary.addEventListener("click", () => this.onPrimary());
    this.secondary.addEventListener("click", () => this.onSecondary());
    this.closeButton.addEventListener("click", () => this.close());
    // Capture, so Escape closes this card and does not also open the settings.
    window.addEventListener("keydown", (event) => {
      if (!this.opened || event.code !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      this.close();
    }, true);
    // Enter on one of our buttons must press it, not open the campus chat, which listens on window.
    this.backdrop.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && event.target instanceof HTMLButtonElement) event.stopPropagation();
    });
    this.backdrop.addEventListener("pointerdown", (event) => {
      if (event.target === this.backdrop) this.close();
    });
  }

  isOpen(): boolean {
    return this.opened;
  }

  /** Whether the player has activated the tour. Off by default and on every new visit. */
  isActive(): boolean {
    return this.active;
  }

  /** Turns the tour on at its first stop: fresh progress, the marker on stop one, no card. */
  activate(): void {
    if (this.active) return;
    this.active = true;
    this.progress = startTour(freshTour());
    this.save();
    const next = this.nextPlace();
    if (next) this.markerFor(next);
  }

  /** Turns the tour off: the card closes, its marker goes, and nothing of it shows or listens again until activated. */
  deactivate(): void {
    if (!this.active) return;
    this.active = false;
    this.close();
    this.restart();
  }

  progressNow(): TourProgress {
    return this.progress;
  }

  /** How many stops exist in this pack. */
  stopCount(): number {
    return this.places.length;
  }

  /** The stop the player stands at (within the arrival distance of its footprint), nearest first. */
  stopNear(x: number, z: number): TourPlace | null {
    let best: TourPlace | null = null;
    let bestDistance = Infinity;
    for (const place of this.places) {
      const distance = distanceToPlace(place, x, z);
      if (distance <= ARRIVE_METRES && distance < bestDistance) {
        best = place;
        bestDistance = distance;
      }
    }
    return best;
  }

  nextPlace(): TourPlace | null {
    const stop = nextStop(this.progress, this.places.map((place) => place.stop));
    return stop ? this.places.find((place) => place.stop.id === stop.id) ?? null : null;
  }

  /** The localized name of a stop, for prompts. */
  name(place: TourPlace): string {
    return this.host.locale.t(place.stop.title);
  }

  /** Per frame: reaching the next stop of a started tour opens its card (on foot only). */
  update(x: number, z: number, onFoot: boolean): void {
    this.syncLanguage();
    if (!this.active || this.opened || !onFoot || !this.progress.started) return;
    const next = this.nextPlace();
    if (!next || !arrived(next, x, z)) return;
    this.progress = arriveAt(this.progress, next.stop.id, this.places.map((place) => place.stop));
    this.save();
    if (this.host.waypointId() === next.id) this.host.setWaypoint(null);
    this.showStop(next);
  }

  /**
   * The locale has no change event, so the per-frame update notices a new language: the open card is drawn
   * again and a marker this tour set gets the stop's name in the new language.
   */
  syncLanguage(): void {
    const lang = this.host.locale.lang();
    if (lang === this.lang) return;
    this.lang = lang;
    const id = this.host.waypointId();
    const marked = id === undefined ? undefined : this.places.find((place) => place.id === id);
    if (marked) this.markerFor(marked);
    if (!this.opened) return;
    if (this.view.kind === "stop") this.renderStop(this.view.place);
    else this.renderOverview();
  }

  /** Opens the overview (it lists the stops and offers Start over); only while the tour is active. */
  open(): void {
    if (!this.active) return;
    this.show();
    this.renderOverview();
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.backdrop.hidden = true;
    this.trap.deactivate();
    (document.activeElement as HTMLElement | null)?.blur();
  }

  /** Back to the start, for a new run. */
  restart(): void {
    this.progress = freshTour();
    this.save();
    if (this.host.waypointId() && this.places.some((place) => place.id === this.host.waypointId())) this.host.setWaypoint(null);
  }

  private show(): void {
    if (this.opened) return;
    this.host.beforeOpen?.();
    if (document.pointerLockElement) document.exitPointerLock();
    this.opened = true;
    this.backdrop.hidden = false;
  }

  private showStop(place: TourPlace): void {
    this.show();
    this.renderStop(place);
  }

  private markerFor(place: TourPlace): void {
    this.host.setWaypoint({ ...place, name: this.name(place) });
  }

  private t(message: Parameters<Locale["t"]>[0], values: Record<string, string> = {}): string {
    return fill(this.host.locale.t(message), values);
  }

  private progressLine(): string {
    const total = this.stopCount();
    return this.progress.visited.length >= total
      ? this.t("tourComplete", { total: String(total) })
      : this.t("tourProgress", { n: String(this.progress.visited.length + 1), total: String(total) });
  }

  private buttons(primary: [string, () => void] | null, secondary: [string, () => void] | null): void {
    this.primary.hidden = primary === null;
    this.secondary.hidden = secondary === null;
    if (primary) {
      this.primary.textContent = primary[0];
      this.onPrimary = primary[1];
    }
    if (secondary) {
      this.secondary.textContent = secondary[0];
      this.onSecondary = secondary[1];
    }
    this.backdrop.removeAttribute("inert");
    this.trap.deactivate();
    this.trap.activate();
    (this.primary.hidden ? this.closeButton : this.primary).focus();
  }

  private renderStop(place: TourPlace): void {
    this.view = { kind: "stop", place };
    const index = this.places.indexOf(place);
    this.list.hidden = true;
    this.head.textContent = this.t("tourProgress", { n: String(index + 1), total: String(this.stopCount()) });
    this.title.textContent = this.name(place);
    this.text.textContent = this.t(place.stop.text);
    this.text.hidden = false;
    const next = this.nextPlace();
    this.buttons(
      next
        ? [this.t("tourNext", { name: this.name(next) }), () => {
          this.markerFor(next);
          this.close();
        }]
        : [this.t("tourFinish"), () => this.close()],
      null,
    );
  }

  private renderOverview(): void {
    this.view = { kind: "overview" };
    const next = this.nextPlace();
    this.head.textContent = this.progressLine();
    this.title.textContent = this.t("tourTitle");
    this.text.textContent = !next ? this.t("tourDoneText") : this.t("tourIntro");
    this.text.hidden = false;
    this.list.hidden = false;
    this.list.replaceChildren(
      ...this.places.map((place) => {
        const done = hasVisited(this.progress, place.stop.id);
        const item = make("li", { className: done ? "tour-done" : "" });
        item.append(make("span", { textContent: this.name(place) }), make("small", { textContent: this.t(done ? "tourVisited" : "tourNotYet") }));
        return item;
      }),
    );
    const restart: [string, () => void] = [this.t("tourRestart"), () => {
      this.restart();
      this.renderOverview();
    }];
    if (!next) {
      this.buttons(null, restart);
    } else if (!this.progress.started) {
      this.buttons([this.t("tourStart"), () => {
        this.progress = startTour(this.progress);
        this.save();
        this.markerFor(next);
        this.close();
      }], null);
    } else {
      this.buttons([this.t("tourContinue", { name: this.name(next) }), () => {
        this.markerFor(next);
        this.close();
      }], this.progress.visited.length > 0 ? restart : null);
    }
  }

  private save(): void {
    saveTour(this.progress, this.host.storage ?? browserStorage);
  }
}
