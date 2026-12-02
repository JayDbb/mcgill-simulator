/**
 * The feature registry (FEAT-220). A feature (an activity, a panel, a game) declares itself once here
 * instead of adding its own hook blocks and key to main.ts. The registry knows nothing about the DOM:
 * main.ts builds one, features register themselves with one line, and main.ts calls `update` once per frame.
 * The quick menu and the touch buttons (menu.ts) and the context action are built on what is declared.
 */
import { featureAllowed } from "../core/progressive.ts";
import type { Action } from "../player/input.ts";

export type Language = "en" | "fr";
export type Season = "winter" | "autumn" | "summer";
/** Text in both languages; features carry their own so they never edit the shared message tables. */
export interface Bilingual { en: string; fr: string }

/** What the game knows about the player right now; main.ts supplies it once per frame. */
export interface FeatureContext {
  /** The title screen is gone (a panel may be open). */
  inGame: boolean;
  /** In the game, no transition and no panel open: the game's keys work. */
  playing: boolean;
  /** On foot: not on a bike and not on a sled. */
  onFoot: boolean;
  season: Season;
  /** Feet position, metres. */
  x: number;
  z: number;
  /** Monotonic clock, milliseconds. */
  now: number;
}

/** Where a feature is available. Every given condition must hold. */
export interface FeatureWhere {
  season?: readonly Season[];
  onFoot?: boolean;
  /** Standing at a place: a sled spot, a rack, a landmark. */
  near?: (ctx: FeatureContext) => boolean;
}

export interface Feature {
  /** Unique, lower case, for example "sled". */
  id: string;
  title: Bilingual;
  /** The direct key action (the key stays remappable in Settings, Controls); the menu shows its key. */
  action?: Action;
  where?: FeatureWhere;
  /** A further check when `where` is not enough. */
  available?(ctx: FeatureContext): boolean;
  /**
   * Takes part in the context action key when set; the highest wins. A running contextual feature is
   * stopped by the key before anything new starts.
   */
  contextPriority?: number;
  /** One line shown in the HUD while the feature is active or available; null for none. */
  prompt?(ctx: FeatureContext): Bilingual | string | null;
  /** While active, movement and the game's other keys are off (a panel or dialog). */
  blocksMovement?: boolean;
  /** An on-screen button for touch; `className` defaults to `touch-<id>`. */
  touch?: { label: Bilingual; className?: string };
  /** Kept out of the quick menu (the menu itself). */
  unlisted?: boolean;
  start(): void;
  stop(): void;
  /**
   * What a press of the feature's own key does, when that is not simply start or stop (the sled key
   * sits down and stands up, the snowball key packs then throws). The menu and touch buttons use it.
   */
  press?(): void;
  isActive(): boolean;
  update?(dt: number, ctx: FeatureContext): void;
}

export interface RegistryHost {
  context(): FeatureContext;
  language(): Language;
  /** False while the rest of the world is still being built (PERF-506): some features then wait (core/progressive.ts). */
  worldBuilt?(): boolean;
}

export class FeatureRegistry {
  private readonly features: Feature[] = [];
  private readonly host: RegistryHost;
  private readonly listeners: Array<(ctx: FeatureContext) => void> = [];

  constructor(host: RegistryHost) {
    this.host = host;
  }

  /** The one line a feature adds. Returns the feature, so a caller can keep it. */
  register<T extends Feature>(feature: T): T {
    if (!/^[a-z][a-z0-9-]*$/.test(feature.id)) throw new Error(`bad feature id "${feature.id}"`);
    if (this.get(feature.id)) throw new Error(`feature "${feature.id}" is already registered`);
    this.features.push(feature);
    return feature;
  }

  get(id: string): Feature | undefined {
    return this.features.find((feature) => feature.id === id);
  }

  all(): readonly Feature[] {
    return this.features;
  }

  context(): FeatureContext {
    return this.host.context();
  }

  language(): Language {
    return this.host.language();
  }

  text(text: Bilingual | string): string {
    return typeof text === "string" ? text : text[this.host.language()];
  }

  /** Whether the feature's conditions hold here (whether or not it already runs). */
  isAvailable(feature: Feature, ctx: FeatureContext = this.host.context()): boolean {
    return this.isWaiting(feature, ctx) ? false : this.conditionsHold(feature, ctx);
  }

  /** True when only the unfinished campus (PERF-506) keeps the feature from starting here. */
  isWaiting(feature: Feature, ctx: FeatureContext = this.host.context()): boolean {
    return !featureAllowed(feature.id, this.host.worldBuilt?.() ?? true) && this.conditionsHold(feature, ctx);
  }

  private conditionsHold(feature: Feature, ctx: FeatureContext): boolean {
    const where = feature.where;
    if (!ctx.playing) return false;
    if (where?.season && !where.season.includes(ctx.season)) return false;
    if (where?.onFoot && !ctx.onFoot) return false;
    if (where?.near && !where.near(ctx)) return false;
    return feature.available?.(ctx) ?? true;
  }

  /** What the quick menu lists: running features (so they can be stopped) and available ones. */
  listed(ctx: FeatureContext = this.host.context()): Feature[] {
    return this.features.filter((feature) => !feature.unlisted && (feature.isActive() || this.isAvailable(feature, ctx)));
  }

  /** What the quick menu lists as unavailable until the campus is built. */
  waiting(ctx: FeatureContext = this.host.context()): Feature[] {
    return this.features.filter((feature) => !feature.unlisted && !feature.isActive() && this.isWaiting(feature, ctx));
  }

  /** Presses a feature: starts it, or stops it when it runs. False when it is not available. */
  toggle(id: string): boolean {
    const feature = this.get(id);
    if (!feature) return false;
    const running = feature.isActive();
    if (!running && !this.isAvailable(feature)) return false;
    if (feature.press) feature.press();
    else if (running) feature.stop();
    else feature.start();
    return true;
  }

  /** The feature the context action key would act on: a running contextual one, else the best available. */
  contextTarget(ctx: FeatureContext = this.host.context()): { feature: Feature; stopping: boolean } | null {
    const priority = (feature: Feature): number => feature.contextPriority ?? 0;
    const contextual = this.features.filter((feature) => feature.contextPriority !== undefined);
    const best = (list: Feature[]): Feature | null => list.reduce<Feature | null>((a, b) => (a && priority(a) >= priority(b) ? a : b), null);
    const running = best(contextual.filter((feature) => feature.isActive()));
    if (running) return { feature: running, stopping: true };
    const offered = best(contextual.filter((feature) => this.isAvailable(feature, ctx)));
    return offered ? { feature: offered, stopping: false } : null;
  }

  /** The context action key. True when it did something. */
  contextAction(): boolean {
    if (!this.host.context().playing) return false;
    const target = this.contextTarget();
    if (!target) return false;
    if (target.stopping) target.feature.stop();
    else target.feature.start();
    return true;
  }

  /** True while an active feature takes the movement and the other keys (a panel or dialog is open); `except` leaves one out, so a panel's own key can still close it. */
  blocking(except?: string): boolean {
    return this.features.some((feature) => feature.id !== except && feature.blocksMovement === true && feature.isActive());
  }

  /** The HUD prompt: running features first, then available ones, each by context priority; null for none. */
  prompt(base: FeatureContext = this.host.context()): string | null {
    // A prompt stays up under a panel, as the game's prompts always did.
    const ctx = { ...base, playing: base.inGame };
    const priority = (feature: Feature): number => feature.contextPriority ?? 0;
    const ranked = this.features
      .filter((feature) => feature.prompt && (feature.isActive() || this.isAvailable(feature, ctx)))
      .sort((a, b) => Number(b.isActive()) - Number(a.isActive()) || priority(b) - priority(a));
    for (const feature of ranked) {
      const text = feature.prompt!(ctx);
      if (text !== null) return this.text(text);
    }
    return null;
  }

  /** A listener called after each `update` (the touch buttons follow what is available). */
  onUpdate(listener: (ctx: FeatureContext) => void): void {
    this.listeners.push(listener);
  }

  /** Once per frame, from main.ts. */
  update(dt: number): void {
    const ctx = this.host.context();
    for (const feature of this.features) feature.update?.(dt, ctx);
    for (const listener of this.listeners) listener(ctx);
  }
}
