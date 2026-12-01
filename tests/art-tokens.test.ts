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
    const old = /ed1b2f|rgba?\(\s*237[\s,]+27[\s,]+47/i;
    expect(sources.filter((path) => old.test(read(path)))).toEqual([]);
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

  it("keeps the stylesheet's :root copies equal to the tokens", () => {
    const root = /:root\s*\{([^}]*)\}/.exec(read("src/ui/style.css"))![1]!;
    const css = Object.fromEntries([...root.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/g)].map((m) => [m[1], m[2]]));
    expect(css).toMatchObject({
      "--ui-background": PALETTE.deepShadow,
      "--ui-text": PALETTE.snowLight,
      "--ui-link": PALETTE.snowShade,
      "--ui-notice": PALETTE.warmLight,
      "--ui-focus": PALETTE.accent,
      "--ui-accent": PALETTE.accent,
      "--ui-sky": PALETTE.skyHorizon,
      "--panel-solid": PALETTE.skyTop,
    });
  });
});
