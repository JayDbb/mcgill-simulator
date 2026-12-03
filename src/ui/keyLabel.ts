/**
 * The player's current key for an action, as text for prompts, hints and strings. Strings never name a rebindable
 * key as a literal letter: they carry a `{k:action}` token, and `resolveKeys` swaps it for this label (so a remap
 * changes the text at once). Pure apart from the one bindings source main.ts sets.
 */
import { ACTIONS, DEFAULT_BINDINGS, type Action } from "../player/input.ts";
import { KEY_MARK, tidyHint, touchUi } from "./touchHints.ts";

type Language = "en" | "fr";
type BindingsSource = () => Readonly<Record<Action, readonly string[]>>;

let source: BindingsSource | null = null;

/** main.ts gives the live bindings (Input.getBindings); without it the defaults are used. */
export function setBindingsSource(next: BindingsSource | null): void {
  source = next;
}

/** `primary` is the left mouse button, which is not a key. */
export type KeyTarget = Action | "primary";

const WORDS: Record<string, { en: string; fr: string }> = {
  ShiftLeft: { en: "Shift", fr: "Maj" },
  ShiftRight: { en: "Shift", fr: "Maj" },
  Space: { en: "Space", fr: "Espace" },
  ControlLeft: { en: "Ctrl", fr: "Ctrl" },
  ControlRight: { en: "Ctrl", fr: "Ctrl" },
  Backquote: { en: "`", fr: "`" },
  Backslash: { en: "\\", fr: "\\" },
};

const MOUSE: Record<Language, string> = { en: "Click", fr: "Clic" };

/** The text of one key code: a letter or digit uppercase, short words for Shift and Space. */
export function codeLabel(code: string, language: Language = "en"): string {
  return WORDS[code]?.[language] ?? code.replace(/^(Key|Digit|Arrow)/, "").replace(/(Left|Right)$/, "").toUpperCase();
}

/** The first key bound to the action now; its default when none is bound; "" when there is neither. */
export function keyLabel(target: KeyTarget, language: Language = "en"): string {
  if (target === "primary") return MOUSE[language];
  const bound = source?.()[target]?.find((code) => code.length > 0);
  const code = bound ?? DEFAULT_BINDINGS[target][0];
  return code ? codeLabel(code, language) : "";
}

const TOKEN = /\{k:(\w+)\}/g;
const KNOWN = new Set<string>([...ACTIONS, "primary"]);

/** Swaps every `{k:action}` token of a string for the player's key; unknown names are left as written. */
export function resolveKeys(text: string, language: Language = "en"): string {
  if (!text.includes("{k:")) return text;
  // On a touch screen a short prompt loses its key ("E Ride" reads "Ride"). A long list of controls is the
  // reference text for a keyboard (Settings, Controls) and stays as it is.
  const hide = touchUi() && (text.match(TOKEN) ?? []).length < 4;
  const out = text.replace(TOKEN, (match, name: string) => (KNOWN.has(name) ? (hide ? KEY_MARK : keyLabel(name as KeyTarget, language)) : match));
  return hide ? tidyHint(out) : out;
}
