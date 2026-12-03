/**
 * No keyboard hints on a touch screen. A phone has no E or Space, so a prompt that says "E · sit on the sled"
 * means nothing there. Prompt builders put `KEY_MARK` where a key name goes when `touchUi()` is true, and
 * `tidyHint` then removes what the mark leaves behind: a lone key before an action keeps the action
 * ("E Ride" becomes "Ride"); a list of controls loses the parts that only describe keys.
 * On a desktop (no coarse pointer) nothing changes. Pure apart from the media query.
 */
export const KEY_MARK = "\uE000";

let override: boolean | null = null;

/** Tests, and a `?touch=` style switch, can force the answer; null goes back to the media query. */
export function setTouchUi(value: boolean | null): void {
  override = value;
}

export function touchUi(): boolean {
  if (override !== null) return override;
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
}

/** The key name for a prompt, or the mark on a touch screen (see `tidyHint`). */
export function hintKey(label: string): string {
  return touchUi() ? KEY_MARK : label;
}

/**
 * Prose (a tour card, a prompt with a `{k:action}` token) for a touch screen: "or press {k:x} to open" reads "or
 * open", a key in brackets goes, and a key leading a short prompt goes with the rest kept ("{k:bike} Ride" is
 * "Ride"). Works on the text before the token is resolved. Without a touch screen it returns the text as it was.
 */
export function touchProse(text: string): string {
  if (!touchUi()) return text;
  const lead = /^\{k:\w+\}\s*/.test(text);
  const out = text
    .replace(/ ?\(\{k:\w+\}\)/g, "")
    .replace(/appuyez sur (?:\{k:\w+\}|la touche d[’']action) pour ouvrir /gu, "ouvrez ")
    .replace(/appuyez sur (?:\{k:\w+\}|la touche d[’']action) pour (\p{L}+)er /gu, "$1ez ")
    .replace(/press (?:\{k:\w+\}|the action key) to /gi, "")
    .replace(/^\{k:\w+\}\s*/, "");
  return lead ? capital(out) : out;
}

const MARKS = new RegExp(KEY_MARK, "g");
const capital = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Removes the key marks from a prompt and the words that only described keys. Without a mark, returns the text as it was. */
export function tidyHint(text: string): string {
  if (!text.includes(KEY_MARK)) return text;
  const total = (text.match(MARKS) ?? []).length;
  const segments = text.split(" · ").map((s) => s.trim()).filter((s) => s.length > 0);
  const kept: string[] = [];
  for (const segment of segments) {
    const marks = (segment.match(MARKS) ?? []).length;
    const rest = segment.replace(MARKS, "").replace(/[\s:/]+/g, " ").trim();
    if (marks === 0) kept.push(segment);
    // A key on its own, or a single key leading a segment of a single-key prompt: keep what it was for.
    else if (rest === "") continue;
    else if (total === 1 && segment.startsWith(KEY_MARK)) kept.push(rest);
    // Otherwise the segment describes keys ("E and F steer"), which a touch screen does not have.
  }
  return capital(kept.join(" · ").replace(MARKS, "").replace(/\s{2,}/g, " ").trim());
}
