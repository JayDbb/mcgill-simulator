/** ART-110.2: compact controls hint that fades after a quiet moment. */
const FADE_AFTER_MS = 5_000;
const FADE_CLASS = "is-faded";

export class HelpHint {
  private timer: number | null = null;
  private active = false;
  private readonly element: HTMLElement;
  private readonly root: Window;

  constructor(element: HTMLElement, root: Window = window) {
    this.element = element;
    this.root = root;
    this.element.classList.add("help-hint");
  }

  /** Call when Explore starts so the hint is visible, then schedules a fade. */
  start(): void {
    this.active = true;
    this.element.classList.remove(FADE_CLASS);
    this.bump();
    this.root.addEventListener("keydown", this.onActivity, true);
    this.root.addEventListener("pointerdown", this.onActivity, true);
  }

  stop(): void {
    this.active = false;
    this.clearTimer();
    this.root.removeEventListener("keydown", this.onActivity, true);
    this.root.removeEventListener("pointerdown", this.onActivity, true);
  }

  private readonly onActivity = (): void => {
    if (!this.active) return;
    this.element.classList.remove(FADE_CLASS);
    this.bump();
  };

  private bump(): void {
    this.clearTimer();
    this.timer = this.root.setTimeout(() => {
      if (this.active) this.element.classList.add(FADE_CLASS);
    }, FADE_AFTER_MS);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      this.root.clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
