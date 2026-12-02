/** Strings never name a rebindable key as a literal: they carry {k:action} tokens that read the player's bindings. */
import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DEFAULT_BINDINGS, ACTIONS, type Action } from "../src/player/input.ts";
import { codeLabel, keyLabel, resolveKeys, setBindingsSource } from "../src/ui/keyLabel.ts";
import { messages } from "../src/ui/locale.ts";

const bindings = (patch: Partial<Record<Action, string[]>> = {}): Record<Action, string[]> => {
  const out = {} as Record<Action, string[]>;
  for (const a of ACTIONS) out[a] = [...DEFAULT_BINDINGS[a]];
  return { ...out, ...patch };
};

afterEach(() => setBindingsSource(null));

describe("keyLabel", () => {
  it("reads the current binding, uppercase, with the default as fallback and a mouse label for the primary action", () => {
    expect(keyLabel("bike")).toBe("E");
    setBindingsSource(() => bindings({ bike: ["KeyU"], interact: [] }));
    expect(keyLabel("bike")).toBe("U");
    expect(keyLabel("interact")).toBe("F");
    expect(keyLabel("jump", "fr")).toBe("Espace");
    expect(keyLabel("sprint", "fr")).toBe("Maj");
    expect(keyLabel("primary", "en")).toBe("Click");
    expect(keyLabel("primary", "fr")).toBe("Clic");
    expect(codeLabel("Digit7")).toBe("7");
  });

  it("leaves unknown tokens and plain text alone", () => {
    expect(resolveKeys("{k:nothing} {key} plain")).toBe("{k:nothing} {key} plain");
  });
});

describe("rebinding changes the text", () => {
  const ride = (lang: "en" | "fr"): string => resolveKeys(messages[lang].ridePrompt, lang);

  it("bike prompts, the dash hints and the controls note follow the bindings in English and French", () => {
    expect(ride("en")).toBe("E Ride");
    expect(ride("fr")).toBe("E Monter à vélo");
    setBindingsSource(() => bindings({ bike: ["KeyU"], dash: ["KeyK"], jump: ["KeyJ"] }));
    expect(ride("en")).toBe("U Ride");
    expect(ride("fr")).toBe("U Monter à vélo");
    for (const lang of ["en", "fr"] as const) {
      expect(resolveKeys(messages[lang].dashHoldAbandon, lang)).toContain("K");
      expect(resolveKeys(messages[lang].bikeHint, lang)).toContain("J");
      expect(resolveKeys(messages[lang].controlsNote, lang)).toContain("U bike".replace("bike", lang === "en" ? "bike" : "pour le vélo"));
    }
  });
});

/** Single capital letters that mean a key. "A" and "I" are also words, so only the key-like forms of them count. */
const LITERAL_KEY = /(^|[\s(·/])([B-HJ-Z]|A(?=[/·)])|(?<=[/·(])A)(?=$|[\s)·/,.:;])/;
const LITERAL_WORD = /\b(Shift|Maj|Space|Espace)\b/;

/** Not rebindable actions: photo mode's fixed keys (Q/E height), the reserved raw-listener keys (Enter, /, N, T), and a plain French word. */
const FIXED_KEYS = new Set(["photoKeys", "bindReserved", "directoryArea"]);

describe("no literal key names in the locale tables", () => {
  for (const lang of ["en", "fr"] as const) {
    it(`${lang}: no string names a rebindable key as a letter or word`, () => {
      const offenders: string[] = [];
      for (const [name, value] of Object.entries(messages[lang])) {
        if (FIXED_KEYS.has(name)) continue;
        const text = String(value).replace(/\{[^}]*\}/g, "");
        if (LITERAL_KEY.test(text) || LITERAL_WORD.test(text)) offenders.push(`${name}: ${value}`);
      }
      expect(offenders).toEqual([]);
    });
  }

  it("the bike feature prompts carry tokens, not letters", () => {
    const source = readFileSync(new URL("../src/player/bikeFeature.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/"E [A-Z]/);
    expect(source).toContain("{k:bike}");
  });

  it("every token names a real action or the primary mouse button", () => {
    const names = new Set<string>([...ACTIONS, "primary"]);
    for (const lang of ["en", "fr"] as const) {
      for (const [name, value] of Object.entries(messages[lang])) {
        for (const match of String(value).matchAll(/\{k:(\w+)\}/g)) expect(names.has(match[1]!), `${lang}.${name}`).toBe(true);
      }
    }
  });
});
