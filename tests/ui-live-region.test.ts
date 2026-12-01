/** UX-102.3: live-region markup expectations for HUD and status. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

describe("UX-102.3 live regions", () => {
  it("marks area banner and prompts as polite live regions", () => {
    expect(html).toMatch(/id="area-banner"[^>]*aria-live="polite"/);
    expect(html).toMatch(/id="hud-prompts"[^>]*aria-live="polite"/);
    expect(html).toMatch(/id="status"[^>]*aria-live="polite"/);
  });
});
