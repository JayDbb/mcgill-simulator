/** ART-110.4: collapsed credits panel with always-visible map attribution. */
import type { Locale, Message } from "./locale.ts";

export class CreditsPanel {
  private open = false;
  private readonly details: HTMLElement;
  private readonly toggle: HTMLButtonElement;
  private readonly locale: Locale;

  constructor(details: HTMLElement, toggle: HTMLButtonElement, locale: Locale) {
    this.details = details;
    this.toggle = toggle;
    this.locale = locale;
    this.toggle.addEventListener("click", () => this.setOpen(!this.open));
    this.apply();
  }

  isOpen(): boolean {
    return this.open;
  }

  setOpen(open: boolean): void {
    this.open = open;
    this.apply();
  }

  /** Refresh button label after a language change. */
  refresh(): void {
    this.apply();
  }

  private apply(): void {
    this.details.hidden = !this.open;
    this.toggle.setAttribute("aria-expanded", this.open ? "true" : "false");
    const key: Message = this.open ? "creditsClose" : "creditsOpen";
    this.toggle.dataset.text = key;
    this.toggle.textContent = this.locale.t(key);
  }
}
