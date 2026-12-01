import type { Input } from "../../player/input.ts";
import type { WorldCollision, WorldData } from "../../world/types.ts";

type Bounds = WorldData["bounds"];
import type { Locale, Message } from "../locale.ts";
import { SHARE_PARAM, parseShare, shareUrl, type ShareView } from "./link.ts";
import { shareStartPoint } from "./start.ts";
import "./share.css";

const NOTE_SHOWN_MS = 6000;

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { className?: string } = {}): HTMLElementTagNameMap[K] {
  return Object.assign(document.createElement(tag), props);
}

export interface ShareHost {
  hud: HTMLElement;
  locale: Locale;
  input: Input;
  /** What the link describes right now. */
  view: () => ShareView;
  /** Called before the panel opens, e.g. to release pointer lock. */
  beforeOpen?: () => void;
  /** Whether the key may act now (playing, no other panel). Defaults to always. */
  canAct?: () => boolean;
}

export interface SharedStart {
  x: number;
  z: number;
  facing: number;
}

export interface ShareStartHost {
  hud: HTMLElement;
  collision: WorldCollision;
  bounds: Bounds;
  spawn: SharedStart;
}

/**
 * "Share this place": a button and key that put a link to the player's spot in a text field and on the clipboard (or
 * the system share sheet on touch devices), and the reading of such a link at startup.
 */
export class Share {
  private readonly host: ShareHost;
  private readonly openButton: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly field: HTMLInputElement;
  private readonly status: HTMLElement;
  private readonly note: HTMLElement;
  private readonly shareButton: HTMLButtonElement;
  private opened = false;
  private noteTimer = 0;
  private statusKey: Message = "shareReady";

  constructor(host: ShareHost) {
    this.host = host;
    const { locale } = host;
    const root = make("div", { id: "share" });
    this.openButton = make("button", { type: "button", id: "share-open", className: "panel" });
    this.openButton.setAttribute("aria-haspopup", "dialog");
    this.openButton.setAttribute("aria-expanded", "false");
    this.openButton.setAttribute("aria-controls", "share-panel");
    locale.setText(this.openButton, "shareOpen");

    this.panel = make("div", { id: "share-panel", className: "panel", hidden: true });
    this.panel.setAttribute("role", "dialog");
    this.panel.setAttribute("aria-labelledby", "share-title");
    const title = make("h2", { id: "share-title" });
    locale.setText(title, "shareTitle");
    const label = make("label", { htmlFor: "share-link" });
    locale.setText(label, "shareLabel");
    this.field = make("input", { id: "share-link", type: "text", readOnly: true, autocomplete: "off", spellcheck: false });
    this.field.setAttribute("aria-describedby", "share-help share-status");
    const help = make("p", { id: "share-help", className: "share-small" });
    locale.setText(help, "shareHelp");
    this.status = make("p", { id: "share-status" });
    this.status.setAttribute("role", "status");
    const buttons = make("div", { className: "share-buttons" });
    const copy = make("button", { type: "button", id: "share-copy" });
    locale.setText(copy, "shareCopy");
    this.shareButton = make("button", { type: "button", id: "share-share" });
    locale.setText(this.shareButton, "shareShare");
    this.shareButton.hidden = typeof navigator.share !== "function";
    const close = make("button", { type: "button", id: "share-close" });
    locale.setText(close, "shareClose");
    buttons.append(copy, this.shareButton, close);
    this.panel.append(title, label, this.field, help, this.status, buttons);

    this.note = make("div", { id: "share-note", className: "panel", hidden: true });
    this.note.setAttribute("role", "status");

    root.append(this.openButton, this.panel, this.note);
    host.hud.append(root);

    this.openButton.addEventListener("click", () => (this.opened ? this.close() : this.open(true)));
    copy.addEventListener("click", () => void this.copy());
    this.shareButton.addEventListener("click", () => void this.nativeShare());
    close.addEventListener("click", () => this.close());
    this.field.addEventListener("focus", () => this.field.select());
    this.panel.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      this.close();
    });
    window.addEventListener("pointerdown", (event) => {
      if (this.opened && !root.contains(event.target as Node)) this.close();
    });
    host.input.onPress("shareHere", () => {
      if (!(host.canAct?.() ?? true)) return;
      if (this.opened) this.close();
      else this.open(true);
    });
    // Say which key opens this, following the player's own binding.
    const key = (host.input.getBindings().shareHere ?? [])[0]?.replace(/^Key/, "").replace(/^Digit/, "");
    if (key) this.openButton.title = host.locale.t("shareKey").replace("{key}", key);
  }

  isOpen(): boolean {
    return this.opened;
  }

  /** Builds the link, shows it, and (when `send`) copies it or opens the share sheet on touch devices. */
  open(send: boolean): void {
    if (this.opened) return;
    this.host.beforeOpen?.();
    this.opened = true;
    this.panel.hidden = false;
    this.openButton.setAttribute("aria-expanded", "true");
    this.field.value = shareUrl(this.host.view(), window.location);
    this.setStatus("shareReady");
    if (send) {
      if (window.matchMedia("(pointer: coarse)").matches && typeof navigator.share === "function") void this.nativeShare();
      else void this.copy();
    }
    this.field.focus();
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.panel.hidden = true;
    this.openButton.setAttribute("aria-expanded", "false");
    (document.activeElement as HTMLElement | null)?.blur();
  }

  /** Refreshes the status line text in the current language. */
  private setStatus(key: Message): void {
    this.statusKey = key;
    this.host.locale.setText(this.status, key);
  }

  private async copy(): Promise<void> {
    const text = this.field.value;
    let ok: boolean;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      // Blocked or unavailable (no permission, insecure page): try the old route, then the manual field.
      try {
        this.field.focus();
        this.field.select();
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
    }
    this.setStatus(ok ? "shareCopied" : "shareBlocked");
    this.field.focus();
    this.field.select();
  }

  private async nativeShare(): Promise<void> {
    try {
      await navigator.share({ title: this.host.locale.t("shareTitle"), url: this.field.value });
      this.setStatus("shareShared");
    } catch (error) {
      // A cancelled sheet is not a failure; anything else falls back to the clipboard.
      if ((error as { name?: string } | null)?.name === "AbortError") this.setStatus("shareReady");
      else await this.copy();
    }
  }

  /** Shows a short note at the top of the share block (used for the arrival message). */
  flash(key: Message): void {
    this.host.locale.setText(this.note, key);
    this.note.hidden = false;
    window.clearTimeout(this.noteTimer);
    this.noteTimer = window.setTimeout(() => {
      this.note.hidden = true;
    }, NOTE_SHOWN_MS);
  }

  /** Shows the note once the HUD is shown (the title screen hides it), then watches no more. */
  flashWhenVisible(key: Message): void {
    const show = (): boolean => {
      if (this.host.hud.hidden) return false;
      this.flash(key);
      return true;
    };
    if (show()) return;
    const watcher = new MutationObserver(() => {
      if (show()) watcher.disconnect();
    });
    watcher.observe(this.host.hud, { attributes: true, attributeFilter: ["hidden"] });
  }

  /** Last status key, for tests. */
  lastStatus(): Message {
    return this.statusKey;
  }
}

const HUD_SELECTS = { time: "hud-time", weather: "hud-weather", season: "hud-season" } as const;

/**
 * Reads the share parameter once at startup. Returns where to start (snapped to a free walkable point, or the normal
 * spawn when there is none) and applies the shared time, weather and season through the HUD's own selects. Returns
 * null, changing nothing, when there is no valid link.
 */
export function readSharedStart(host: ShareStartHost, query: URLSearchParams): { start: SharedStart; note: Message } | null {
  const parsed = parseShare(query.get(SHARE_PARAM));
  if (!parsed) return null;
  for (const [field, id] of Object.entries(HUD_SELECTS) as Array<[keyof typeof HUD_SELECTS, string]>) {
    const value = parsed[field];
    const select = host.hud.querySelector<HTMLSelectElement>(`#${id}`);
    if (!value || !select) continue;
    select.value = value;
    select.dispatchEvent(new Event("change"));
  }
  const point = shareStartPoint(host.collision, host.bounds, host.spawn, parsed.x, parsed.z);
  if (!point) return { start: { ...host.spawn }, note: "shareArrivedFallback" };
  const moved = Math.hypot(point.x - parsed.x, point.z - parsed.z) > 1;
  return {
    start: { x: point.x, z: point.z, facing: parsed.yaw ?? host.spawn.facing },
    note: moved ? "shareArrivedMoved" : "shareArrivedOk",
  };
}
