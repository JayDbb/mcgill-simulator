import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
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

  it("the web fonts are self-hosted with font-display swap", () => {
    // ART-119 added Cormorant Garamond and IBM Plex Mono beside IBM Plex Sans (all SIL OFL, provenance in docs/provenance).
    const css = readFileSync(join(ROOT, "src/ui/fonts.css"), "utf8");
    for (const family of ["IBM Plex Sans", "Cormorant Garamond", "IBM Plex Mono"]) {
      expect(css).toMatch(new RegExp(`font-family:\\s*"${family}"`));
    }
    const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
    expect(faces.length).toBeGreaterThan(0);
    for (const face of faces) expect(face).toMatch(/font-display:\s*swap/);
    const urls = [...css.matchAll(/url\(["']?([^)"']+)["']?\)/g)].map((m) => m[1]!);
    expect(urls.length).toBe(faces.length);
    for (const url of urls) {
      expect(url).toMatch(/^\/fonts\/(ibm-plex-sans|cormorant-garamond|ibm-plex-mono)-latin-(400|600)-normal\.woff2$/);
      expect(existsSync(join(ROOT, "public", url)), `${url} is shipped under public/`).toBe(true);
    }
  });
});
