/**
 * The feature registry (FEAT-220). A feature (an activity, a panel, a game) declares itself once here
 * instead of adding its own hook blocks and key to main.ts. The registry knows nothing about the DOM:
 * main.ts builds one, features register themselves with one line, and main.ts calls `update` once per frame.
 * The quick menu and the touch buttons (menu.ts) and the context action are built on what is declared.
 */
import { resolveKeys } from "../ui/keyLabel.ts";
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

/** Pixel icons the action bar can draw (src/features/barIcons.ts). */
export type BarIcon = "bike" | "snowball" | "sled" | "ski" | "tennis" | "fly" | "photo" | "dot";

/** A feature's left-mouse (primary) action. `up` always follows `down`, even when the feature stopped in between. */
export interface PrimaryAction {
  /** Where the click belongs to this feature besides while it is active. */
  when?(ctx: FeatureContext): boolean;
  down(): void;
  up(): void;
}

export interface Feature {
  /** Unique, lower case, for example "sled". */
  id: string;
  title: Bilingual;
  /** A second line under the title in the quick menu, such as why the entry is offered. */
  note?: Bilingual;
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
  /** True while this feature's prompt must show above the others, such as the answer to a key the player just pressed. */
  promptFirst?(): boolean;
  /** While active, movement and the game's other keys are off (a panel or dialog). */
  blocksMovement?: boolean;
  /** An on-screen button for touch; `className` defaults to `touch-<id>`. */
  touch?: { label: Bilingual; className?: string; /** Held: pointer down runs `primary.down`, up runs `primary.up`. */ hold?: boolean };
  /**
   * A slot in the bottom action bar (src/features/actionBar.ts), with a pixel icon. The bar shows it while the feature is
   * available or running, in contextPriority order, and dimmed with a reason when it is relevant but not available here.
   * `key` names the action whose key the cap shows when it is not `action` (tennis starts with E); `label` defaults to the title.
   */
  bar?: { icon: BarIcon; label?: Bilingual; key?: Action; hint?: Bilingual; mouse?: boolean };
  /** True to leave the feature's bar slot out entirely (not even dimmed), such as Fun Mode abilities while Fun Mode is off. */
  barHidden?(): boolean;
  /** Kept out of the quick menu (the menu itself). */
  unlisted?: boolean;
  start(): void;
  stop(): void;
  /**
   * What a press of the feature's own key does, when that is not simply start or stop (the sled key
   * sits down and stands up, the snowball key packs then throws). The menu and touch buttons use it.
   */
  press?(): void;
  /**
   * The main thing the left mouse button does while this feature is active (or, with `when`, wherever `when` holds):
   * `down` on the press, `up` on the release, so a feature can hold and let go (pack then throw, charge then swing).
   * With no such feature the click only looks and locks the pointer. See "Adding a feature" in docs/features.md.
   */
  primary?: PrimaryAction;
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
  /** The feature that got the current primary press and still owes it a release. */
  private primaryHeld: Feature | null = null;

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
    return resolveKeys(typeof text === "string" ? text : text[this.host.language()], this.host.language());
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

  /** The feature the primary (left mouse) press would go to: a running one first, then the best offered; the highest contextPriority wins. */
  primaryTarget(ctx: FeatureContext = this.host.context()): Feature | null {
    if (!ctx.playing) return null;
    const priority = (feature: Feature): number => feature.contextPriority ?? 0;
    const wants = (feature: Feature): boolean => !!feature.primary && (feature.isActive() || (!!feature.primary.when && this.isAvailable(feature, ctx) && feature.primary.when(ctx)));
    return this.features
      .filter(wants)
      .reduce<Feature | null>((a, b) => (a && (Number(a.isActive()) > Number(b.isActive()) || (a.isActive() === b.isActive() && priority(a) >= priority(b))) ? a : b), null);
  }

  /** The left mouse button went down. True when a feature took it (the caller then keeps looking as usual). */
  primaryDown(): boolean {
    if (this.primaryHeld) return true;
    const target = this.primaryTarget();
    if (!target?.primary) return false;
    this.primaryHeld = target;
    target.primary.down();
    return true;
  }

  /** The left mouse button went up (or focus was lost): releases the feature that got the press. */
  primaryUp(): void {
    const held = this.primaryHeld;
    if (!held) return;
    this.primaryHeld = null;
    held.primary?.up();
  }

  /** True while a primary press is held. */
  primaryIsHeld(): boolean {
    return this.primaryHeld !== null;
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
      .sort((a, b) => Number(b.promptFirst?.() ?? false) - Number(a.promptFirst?.() ?? false)
        || Number(b.isActive()) - Number(a.isActive()) || priority(b) - priority(a));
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
    // A panel opened or the game ended under a held click: let go, or the feature would hold forever.
    if (this.primaryHeld && !ctx.playing) this.primaryUp();
    for (const feature of this.features) feature.update?.(dt, ctx);
    for (const listener of this.listeners) listener(ctx);
  }
}
