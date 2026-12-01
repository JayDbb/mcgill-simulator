import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Offline first: the shell must not contact a third party on load (no web fonts, no CDN).
// Plain <a href> credit links are navigation the visitor chooses, so they are allowed.
const ROOT = join(import.meta.dirname, "..");

function cssFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) cssFiles(path, out);
    else if (name.endsWith(".css")) out.push(path);
  }
  return out;
}

const EXTERNAL = /(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}/gi;

describe("no external origins in the shell", () => {
  it("index.html loads nothing from another origin", () => {
    const html = readFileSync(join(ROOT, "index.html"), "utf8");
    const loading = [...html.matchAll(/<(?:link|script|img|source|iframe)\b[^>]*>/gi)].map((m) => m[0]);
    const offenders = loading.filter((tag) => new RegExp(EXTERNAL.source, "i").test(tag));
    expect(offenders).toEqual([]);
  });

  it("no stylesheet references an external origin", () => {
    const offenders: string[] = [];
    for (const file of cssFiles(join(ROOT, "src"))) {
      const css = readFileSync(file, "utf8");
      for (const m of css.matchAll(EXTERNAL)) offenders.push(`${file}: ${m[0]}`);
    }
    expect(offenders).toEqual([]);
  });

  it("the web font is self-hosted with font-display swap", () => {
    const css = readFileSync(join(ROOT, "src/ui/fonts.css"), "utf8");
    expect(css).toMatch(/font-family:\s*"IBM Plex Sans"/);
    expect(css).toMatch(/font-display:\s*swap/);
    for (const m of css.matchAll(/url\(["']?([^)"']+)["']?\)/g)) {
      expect(m[1]).toMatch(/^\/fonts\/ibm-plex-sans-latin-(400|600)-normal\.woff2$/);
    }
  });
});
