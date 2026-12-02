/** The riding hint and the touch bell button, in English and French. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BikeHud } from "../src/ui/bikeHud.ts";
import type { Locale, Message } from "../src/ui/locale.ts";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/ui/style.css", import.meta.url), "utf8");
const strings = readFileSync(new URL("../src/ui/locale.ts", import.meta.url), "utf8");

function hud() {
  const part = () => ({ textContent: "" });
  const speed = part();
  const keys = part();
  const root = {
    hidden: true,
    querySelector: (selector: string) => (selector === "#hud-bike-speed" ? speed : keys),
  } as unknown as HTMLElement;
  const locale = {
    t: (message: Message) => message,
    setText: (element: HTMLElement, message: Message) => { element.textContent = message; },
  } as unknown as Locale;
  return { view: new BikeHud(root, locale), root, speed, keys };
}

describe("bicycle HUD", () => {
  it("shows speed in km/h and the controls only while riding", () => {
    const { view, root, speed, keys } = hud();
    view.update(null, false);
    expect(root.hidden).toBe(true);
    view.update(5, false);
    expect(root.hidden).toBe(false);
    expect(speed.textContent).toBe("18 speedUnit");
    expect(keys.textContent).toBe("bikeHint");
    view.update(-1, true);
    expect(speed.textContent).toBe("4 speedUnit");
    expect(keys.textContent).toBe("bikeHintTouch");
  });

  it("is in the page, with both languages naming the bell key (as a token that resolves to G)", () => {
    expect(html).toContain('id="hud-bike-speed"');
    expect(html).toContain('id="hud-bike-keys"');
    for (const key of ["bikeHint", "bikeHintTouch", "touchBell", "speedUnit", "rackPrompt"]) {
      expect(strings.match(new RegExp(`^  ${key}: `, "gm")), key).toHaveLength(2);
    }
    for (const key of ["bikeHint", "controlsNote"]) {
      const lines = strings.match(new RegExp(`^  ${key}: .*$`, "gm"))!;
      for (const line of lines) expect(line, key).toContain("{k:bell}");
    }
  });

  it("gives touch riders a bell button in the touch dock, which places it clear of the others (tests/hud-layout.browser.ts)", () => {
    expect(css).toMatch(/#touch-dock \{[^}]*display: grid/);
    expect(css).not.toMatch(/\.touch-bell \{[^}]*(right|bottom):/);
  });
});
