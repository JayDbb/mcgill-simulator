/** The small riding hint: how fast, and which controls. Shown only while on the bike. */
import type { Locale } from "./locale.ts";

export class BikeHud {
  private readonly root: HTMLElement;
  private readonly speed: HTMLElement;
  private readonly keys: HTMLElement;
  private readonly locale: Locale;

  constructor(root: HTMLElement, locale: Locale) {
    this.root = root;
    this.speed = root.querySelector("#hud-bike-speed") as HTMLElement;
    this.keys = root.querySelector("#hud-bike-keys") as HTMLElement;
    this.locale = locale;
  }

  /** `speed` in metres per second, or null on foot. */
  update(speed: number | null, touch: boolean): void {
    this.root.hidden = speed === null;
    if (speed === null) return;
    const text = `${Math.round(Math.abs(speed) * 3.6)} ${this.locale.t("speedUnit")}`;
    if (this.speed.textContent !== text) this.speed.textContent = text;
    const message = touch ? "bikeHintTouch" : "bikeHint";
    const hint = this.locale.t(message);
    if (this.keys.textContent !== hint) this.locale.setText(this.keys, message);
  }
}
