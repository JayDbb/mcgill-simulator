import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Campus Dash is secondary", () => {
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  const locale = readFileSync(new URL("../src/ui/locale.ts", import.meta.url), "utf8");

  it("has no permanent idle prompt", () => {
    expect(main).not.toContain("dashStartPrompt");
    expect(locale).not.toContain("dashStartPrompt");
    expect(locale).not.toContain('"H Campus Dash"');
  });

  it("is a quick-menu entry with a one-line explanation, EN and FR", () => {
    expect(main).toContain('id: "campus-dash"');
    expect(main).toContain("Race through 5 checkpoints");
    expect(main).toContain("Course du campus (chrono)");
  });
});
