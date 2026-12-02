/**
 * The bottom action bar without a DOM: which slots it shows and in what order, from the registry state.
 * Unit tested (tests/action-bar.test.ts); actionBar.ts draws it.
 *
 * Core slots are always there: Move, Sprint, Jump, Bike (E), Use (F, the context action), Menu (Z). Context slots are
 * the features that declare `bar`: shown while available or running, in contextPriority order (highest first),
 * at most `maxContext`; spare room is filled with relevant features that do not work here, dimmed with the reason.
 */
import type { Action } from "../player/input.ts";
import { keyIcon } from "./menuModel.ts";

const WORDS: Record<string, Bilingual> = { ShiftLeft: { en: "Shift", fr: "Maj" }, ShiftRight: { en: "Shift", fr: "Maj" }, Space: { en: "Space", fr: "Espace" } };

/** What a key cap says: short words for Shift and Space, the letter otherwise. */
export function keyCap(code: string | undefined, language: Language): string | null {
  if (!code) return null;
  return WORDS[code]?.[language] ?? keyIcon(code);
}
import type { BarIcon, Bilingual, Feature, FeatureContext, FeatureRegistry, Language } from "./registry.ts";

export type BarIconId = BarIcon | "move" | "sprint" | "jump" | "interact" | "bike" | "menu" | "help" | "camera" | "view" | "shoulder";
export type SlotState = "ready" | "active" | "unavailable";

export interface BarSlot {
  /** "move", "sprint", "jump", "bike", "interact", "menu", or the feature id. */
  id: string;
  kind: "core" | "context";
  icon: BarIconId;
  /** The key cap text, for example "E" or "⇧"; null when no key is bound. */
  key: string | null;
  label: string;
  /** The slot is worked by the left mouse button: the bar draws a small mouse instead of a key cap. */
  mouse?: boolean;
  /** The full name when `label` is a short form: shown in the tooltip and read by screen readers. */
  full?: string;
  state: SlotState;
  /** Why it is dimmed, shown on hover and focus. */
  reason?: string;
}

const CORE_TEXT = {
  move: { en: "Move", fr: "Bouger" },
  sprint: { en: "Sprint", fr: "Courir" },
  jump: { en: "Jump", fr: "Sauter" },
  bike: { en: "Bike", fr: "Vélo" },
  interact: { en: "Use", fr: "Agir" },
  menu: { en: "Menu", fr: "Menu" },
} satisfies Record<string, Bilingual>;

/** The camera slots, highest priority first: the narrowest bars keep only the first ones (see cameraSlotCount). */
export const CAMERA_PRIORITY = ["camera", "swapShoulder"] as const satisfies readonly Action[];
export type CameraAction = (typeof CAMERA_PRIORITY)[number];

/** How many camera slots (from CAMERA_PRIORITY) the bar shows at a window width; 0 would hide them all. */
export function cameraSlotCount(width: number): number {
  return width >= 1200 ? 2 : 1;
}

/** Short bar labels that fit a slot; the full name goes to the tooltip and the aria-label. */
const CAMERA_SHORT = {
  firstPerson: { en: "1st person", fr: "1re pers." },
  thirdPerson: { en: "3rd person", fr: "3e pers." },
  swapShoulder: { en: "Shoulder", fr: "Épaule" },
} satisfies Record<string, Bilingual>;

const CAMERA_TEXT = {
  firstPerson: { en: "First person", fr: "Vue subjective" },
  thirdPerson: { en: "Third person", fr: "Vue externe" },
  swapShoulder: { en: "Shoulder", fr: "Épaule" },
} satisfies Record<string, Bilingual>;

const REASONS = {
  winter: { en: "Winter only", fr: "Hiver seulement" },
  seasons: { en: "Not in this season", fr: "Pas en cette saison" },
  afoot: { en: "Get off first", fr: "Descends d'abord" },
  here: { en: "Not here", fr: "Pas ici" },
  loading: { en: "Loading the campus", fr: "Chargement du campus" },
  nothing: { en: "Nothing to use here", fr: "Rien à utiliser ici" },
} satisfies Record<string, Bilingual>;

const text = (language: Language, value: Bilingual): string => value[language];

type Bindings = Readonly<Record<Action, readonly string[]>>;

/** Why a feature that declares a bar slot does not work here; null when it does (or is running). */
export function unavailableReason(registry: FeatureRegistry, feature: Feature, ctx: FeatureContext, language: Language): string | null {
  if (feature.isActive() || registry.isAvailable(feature, ctx)) return null;
  const where = feature.where;
  if (registry.isWaiting(feature, ctx)) return text(language, REASONS.loading);
  if (where?.season && !where.season.includes(ctx.season)) {
    return text(language, where.season.length === 1 && where.season[0] === "winter" ? REASONS.winter : REASONS.seasons);
  }
  if (where?.onFoot && !ctx.onFoot) return feature.bar?.hint ? text(language, feature.bar.hint) : text(language, REASONS.afoot);
  return text(language, feature.bar?.hint ?? REASONS.here);
}

export interface BarOptions {
  /** Most context slots shown at once (about 5 on a wide screen, fewer on a narrow one). */
  maxContext?: number;
  /** How many camera slots to add (cameraSlotCount); default none. */
  cameraSlots?: number;
  /** Whether the camera is in first person now (highlights that slot, switches its label). */
  firstPerson?: boolean;
  /** Overrides the context the registry reads (the bar stays up under a panel). */
  ctx?: FeatureContext;
}

/** The slots to draw, left to right. */
export function barSlots(registry: FeatureRegistry, bindings: Bindings, options: BarOptions = {}): BarSlot[] {
  const language = registry.language();
  const maxContext = options.maxContext ?? 5;
  const base = options.ctx ?? registry.context();
  // A panel being open does not make a feature unavailable: the bar, like the HUD prompt, reads the game as on.
  const ctx: FeatureContext = { ...base, playing: base.inGame };
  const key = (action: Action | undefined): string | null => (action ? keyCap(bindings[action][0], language) : null);
  const priority = (feature: Feature): number => feature.contextPriority ?? 0;

  const target = registry.contextTarget(ctx);
  const interact: BarSlot = {
    id: "interact",
    kind: "core",
    icon: "interact",
    key: key("interact"),
    label: target ? registry.text(target.feature.bar?.label ?? target.feature.title) : text(language, CORE_TEXT.interact),
    state: target ? (target.stopping ? "active" : "ready") : "unavailable",
    ...(target ? {} : { reason: text(language, REASONS.nothing) }),
  };
  const bikeFeature = registry.get("bike");
  const bike: BarSlot = {
    id: "bike",
    kind: "core",
    icon: "bike",
    key: key("bike"),
    label: text(language, CORE_TEXT.bike),
    state: bikeFeature?.isActive() ? "active" : "ready",
  };
  const core: BarSlot[] = [
    { id: "move", kind: "core", icon: "move", key: "WASD", label: text(language, CORE_TEXT.move), state: "ready" },
    { id: "sprint", kind: "core", icon: "sprint", key: key("sprint"), label: text(language, CORE_TEXT.sprint), state: "ready" },
    { id: "jump", kind: "core", icon: "jump", key: key("jump"), label: text(language, CORE_TEXT.jump), state: "ready" },
    bike,
    interact,
    { id: "menu", kind: "core", icon: "menu", key: key("menu"), label: text(language, CORE_TEXT.menu), state: "ready" },
  ];

  const declared = registry.all().filter((feature) => feature.bar && !feature.unlisted && !feature.barHidden?.());
  // Stable sort: equal priorities keep registration order.
  const byPriority = (list: Feature[]): Feature[] => list.map((f, i) => ({ f, i })).sort((a, b) => priority(b.f) - priority(a.f) || a.i - b.i).map((e) => e.f);
  const live = byPriority(declared.filter((feature) => feature.isActive() || registry.isAvailable(feature, ctx)));
  const dim = byPriority(declared.filter((feature) => !live.includes(feature)));
  const chosen = new Set([...live, ...dim].slice(0, maxContext));
  const context: BarSlot[] = byPriority([...chosen]).map((feature) => {
    const reason = unavailableReason(registry, feature, ctx, language);
    const bar = feature.bar!;
    return {
      id: feature.id,
      kind: "context",
      icon: bar.icon,
      key: bar.mouse ? null : key(bar.key ?? feature.action),
      label: registry.text(bar.label ?? feature.title),
      ...(bar.mouse ? { mouse: true } : {}),
      state: feature.isActive() ? "active" : reason === null ? "ready" : "unavailable",
      ...(reason === null ? {} : { reason }),
    };
  });
  // Menu stays the last core slot; context slots sit between Interact and Menu so the keys read E, ..., Z.
  // The mouse slot (the snowball throw) comes first among the contextual slots.
  context.sort((a, b) => Number(Boolean(b.mouse)) - Number(Boolean(a.mouse)));
  const menu = core.pop()!;
  const camera: BarSlot[] = CAMERA_PRIORITY.slice(0, options.cameraSlots ?? 0).map((action) => {
    const first = Boolean(options.firstPerson);
    const label = action === "camera" ? text(language, first ? CAMERA_TEXT.thirdPerson : CAMERA_TEXT.firstPerson) : text(language, CAMERA_TEXT.swapShoulder);
    return {
      id: action,
      kind: "core" as const,
      icon: action === "camera" ? "camera" : "shoulder",
      key: key(action),
      label: text(
        language,
        action === "camera" ? (first ? CAMERA_SHORT.thirdPerson : CAMERA_SHORT.firstPerson) : CAMERA_SHORT.swapShoulder,
      ),
      full: label,
      state: action === "camera" && first ? "active" : "ready",
    };
  });
  return [...core, ...context, ...camera, menu];
}

/** A short string that changes when what the bar would draw changes (to skip redraws). */
export function slotsSignature(slots: readonly BarSlot[]): string {
  return slots.map((s) => `${s.id}|${s.key}|${s.label}|${s.state}|${s.reason ?? ""}`).join(";");
}
