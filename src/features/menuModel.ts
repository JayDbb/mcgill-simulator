/** The quick menu without a DOM: what it lists and how its keys move. Unit tested; menu.ts draws it. */
import type { Action } from "../player/input.ts";
import type { Feature, FeatureRegistry } from "./registry.ts";

export interface MenuEntry {
  id: string;
  title: string;
  /** A second line under the title, when the feature has one. */
  note?: string;
  /** The direct key as the player has bound it, for example "L"; null when it has none. */
  key: string | null;
  active: boolean;
  /** Listed but not startable: why (the campus is still loading). */
  waiting?: boolean;
}

/** "KeyL" reads as "L", "ArrowUp" as "Up", "ShiftLeft" as "Shift". */
export function keyLabel(code: string | undefined): string | null {
  if (!code) return null;
  return code.replace(/^(Key|Digit|Arrow)/, "").replace(/(Left|Right)$/, "") || code;
}

const KEY_ICON: Record<string, string> = {
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→",
  ShiftLeft: "⇧", ShiftRight: "⇧",
  Space: "␣",
  Escape: "Esc",
  Enter: "↵",
  Tab: "⇥",
  Backquote: "`",
  Backslash: "\\",
};

/** A short mark for a keycap. Letters stay as keyLabel draws them. */
export function keyIcon(code: string | undefined): string | null {
  if (!code) return null;
  return KEY_ICON[code] ?? keyLabel(code);
}

/** The entries for the features available now, in registration order. */
export function menuEntries(registry: FeatureRegistry, bindings: Readonly<Record<Action, readonly string[]>>): MenuEntry[] {
  const entry = (feature: Feature, waiting: boolean): MenuEntry => ({
    id: feature.id,
    title: registry.text(feature.title),
    ...(feature.note ? { note: registry.text(feature.note) } : {}),
    key: feature.action ? keyLabel(bindings[feature.action][0]) : null,
    active: feature.isActive(),
    ...(waiting ? { waiting: true } : {}),
  });
  return [...registry.listed().map((feature) => entry(feature, false)), ...registry.waiting().map((feature) => entry(feature, true))];
}

export type MenuKey = { kind: "focus"; index: number } | { kind: "close" } | { kind: "none" };

/**
 * What a key does inside the open menu. `index` is the focused entry (-1 when focus is elsewhere in
 * the dialog), `closeCodes` the player's own menu key. Enter and Space press the focused button natively.
 */
export function menuKey(code: string, index: number, count: number, closeCodes: readonly string[]): MenuKey {
  if (code === "Escape" || closeCodes.includes(code)) return { kind: "close" };
  if (count === 0) return { kind: "none" };
  if (code === "ArrowDown" || code === "ArrowRight") return { kind: "focus", index: index < 0 ? 0 : (index + 1) % count };
  if (code === "ArrowUp" || code === "ArrowLeft") return { kind: "focus", index: index < 0 ? count - 1 : (index - 1 + count) % count };
  if (code === "Home") return { kind: "focus", index: 0 };
  if (code === "End") return { kind: "focus", index: count - 1 };
  return { kind: "none" };
}
