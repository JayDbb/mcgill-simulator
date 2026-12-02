/**
 * FEAT-308.3: split active play from idle and a hidden tab.
 * A connected socket is not play. Visibility + input + heartbeat.
 */

export interface ActivityOptions {
  /** Ms without input before idle while the tab is visible. */
  idleMs?: number;
  now?: () => number;
}

export type ActivityPhase = "hidden" | "idle" | "active";

export class ActivityMonitor {
  private readonly idleMs: number;
  private readonly now: () => number;
  private lastInputAt: number;
  private visible: boolean;
  private activePlayMs = 0;
  private idleMsTotal = 0;
  private hiddenMsTotal = 0;
  private menuMsTotal = 0;
  private lastTickAt: number;
  private inPlay = false;
  private inMenu = false;

  constructor(options: ActivityOptions = {}) {
    this.idleMs = options.idleMs ?? 60_000;
    this.now = options.now ?? Date.now;
    const t = this.now();
    this.lastInputAt = t;
    this.lastTickAt = t;
    this.visible = typeof document === "undefined" ? true : document.visibilityState !== "hidden";
  }

  noteInput(at = this.now()): void {
    this.lastInputAt = at;
  }

  setVisibility(visible: boolean, at = this.now()): void {
    this.tick(at);
    this.visible = visible;
  }

  setInPlay(inPlay: boolean, at = this.now()): void {
    this.tick(at);
    this.inPlay = inPlay;
  }

  setInMenu(inMenu: boolean, at = this.now()): void {
    this.tick(at);
    this.inMenu = inMenu;
  }

  /** Advance clocks. Returns the phase after the tick. */
  tick(at = this.now()): ActivityPhase {
    const dt = Math.max(0, at - this.lastTickAt);
    this.lastTickAt = at;
    const next = this.computePhase(at);
    if (this.inPlay && next === "active") this.activePlayMs += dt;
    else if (next === "idle") this.idleMsTotal += dt;
    else if (next === "hidden") this.hiddenMsTotal += dt;
    if (this.inMenu && next !== "hidden") this.menuMsTotal += dt;
    return next;
  }

  currentPhase(at = this.now()): ActivityPhase {
    return this.computePhase(at);
  }

  /** True only during visible, in-world play with recent input. */
  isActivePlay(at = this.now()): boolean {
    return this.inPlay && this.computePhase(at) === "active";
  }

  totals(): { activePlayMs: number; idleMs: number; hiddenMs: number; menuMs: number } {
    return {
      activePlayMs: this.activePlayMs,
      idleMs: this.idleMsTotal,
      hiddenMs: this.hiddenMsTotal,
      menuMs: this.menuMsTotal,
    };
  }

  private computePhase(at: number): ActivityPhase {
    if (!this.visible) return "hidden";
    if (at - this.lastInputAt >= this.idleMs) return "idle";
    return "active";
  }
}
