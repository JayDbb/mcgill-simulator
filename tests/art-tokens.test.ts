/** ART-101.1: one palette, in the art direction, the code and the HUD stylesheet. */
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PALETTE } from "../src/render/tokens.ts";

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const sources = ["index.html", ...readdirSync(new URL("../src", import.meta.url), { recursive: true, encoding: "utf8" })
  .filter((name) => /\.(ts|css|html)$/.test(name))
  .map((name) => `src/${name}`)];

describe("ART-101.1 art tokens", () => {
  it("matches the palette table in docs/art-direction.md", () => {
    const table = [...read("docs/art-direction.md").matchAll(/^\|[^|]+\| `(#[0-9a-f]{6})` \|$/gm)].map((m) => m[1]);
    expect(Object.values(PALETTE)).toEqual(table);
  });

  it("has no trace of the old accent in app code or UI", () => {
    // ART-119 adopted #ed1b2f as the interface's one scarlet token (--mc-scarlet in the stylesheet's :root, used
    // via var()). Everywhere else, including the world code and any other literal in the stylesheet, it stays retired.
    const old = /ed1b2f|rgba?\(\s*237[\s,]+27[\s,]+47/i;
    const uses = (path: string): boolean => {
      const text = read(path);
      return old.test(path === "src/ui/style.css" ? text.replace(/:root\s*\{[^}]*\}/, "") : text);
    };
    expect(sources.filter(uses)).toEqual([]);
  });

  it("writes palette colours only in tokens.ts and the stylesheet's :root", () => {
    const literal = new RegExp(`(#|0x)(${Object.values(PALETTE).map((c) => c.slice(1)).join("|")})(?![0-9a-f])`, "i");
    const copies = sources.filter((path) => {
      if (path === "src/render/tokens.ts") return false;
      const text = read(path);
      return literal.test(path.endsWith(".css") ? text.replace(/:root\s*\{[^}]*\}/, "") : text);
    });
    expect(copies).toEqual([]);
  });

  it("keeps the stylesheet's :root interface tokens as documented (ART-119)", () => {
    // The interface palette is separate from the world palette (docs/art-direction.md, "Interface palette").
    const root = /:root\s*\{([^}]*)\}/.exec(read("src/ui/style.css"))![1]!;
    const css = Object.fromEntries([...root.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]!.trim()]));
    // Aliases may be renamed (ART-119 follow-ups added --brand-* and --ink hops), so each --ui-* token is compared
    // by the colour it finally resolves to, through any chain of var(...) references.
    const resolve = (name: string, depth = 0): string => {
      const value = css[name];
      if (value === undefined || depth > 8) return "";
      const ref = /^var\((--[\w-]+)\)$/.exec(value);
      return ref ? resolve(ref[1]!, depth + 1) : value.toLowerCase();
    };
    expect(css).toMatchObject({
      "--mc-scarlet": "#ed1b2f",
      "--mc-burgundy": "#821e32",
      "--mc-parchment": "#f3ebdd",
      "--mc-limestone": "#b9b1a3",
      "--mc-ink": "#1c2226",
      "--mc-mount-royal": "#465746",
      "--mc-brass": "#c4a46c",
      "--mc-winter": "#faf8f3",
      "--mc-slate": "#30383e",
    });
    expect({
      background: resolve("--ui-background"),
      text: resolve("--ui-text"),
      link: resolve("--ui-link"),
      notice: resolve("--ui-notice"),
      focus: resolve("--ui-focus"),
      accent: resolve("--ui-accent"),
      sky: resolve("--ui-sky"),
    }).toEqual({
      background: "#1c2226",
      text: "#faf8f3",
      link: "#b9b1a3",
      notice: "#c4a46c",
      focus: "#821e32",
      accent: "#ed1b2f",
      sky: "#b9b1a3",
    });
  });

  it("keeps the world accent out of the interface scarlet", () => {
    expect(PALETTE.accent).toBe("#c8102e");
  });
});
