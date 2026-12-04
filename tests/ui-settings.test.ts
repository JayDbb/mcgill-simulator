/** UX-101.7: settings sheet API surface. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SettingsSheet } from "../src/ui/settings.ts";

describe("UX-101.7 settings sheet", () => {
  it("exports a SettingsSheet with open/close controls", () => {
    expect(typeof SettingsSheet).toBe("function");
    expect(SettingsSheet.prototype.show).toBeTypeOf("function");
    expect(SettingsSheet.prototype.hide).toBeTypeOf("function");
    expect(SettingsSheet.prototype.toggle).toBeTypeOf("function");
    expect(SettingsSheet.prototype.isOpen).toBeTypeOf("function");
  });
});

describe("top-right tools with the Settings sheet open", () => {
  const css = readFileSync(new URL("../src/ui/style.css", import.meta.url), "utf8");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const tools = html.slice(html.indexOf('id="hud-tools"'), html.indexOf('id="world-loading"'));

  it("lifts #hud-tools above the full-screen sheet backdrop so Tour and the passport stay clickable", () => {
    const sheetZ = Number(/\.sheet \{[^}]*z-index:\s*(\d+)/.exec(css)![1]);
    const lifted = /body:has\(#settings:not\(\[hidden\]\)\) #hud-tools \{\s*z-index:\s*(\d+)/.exec(css);
    expect(lifted).not.toBeNull();
    expect(Number(lifted![1])).toBeGreaterThan(sheetZ);
  });

  it("has no top-right map button (the minimap and the M key open the map)", () => {
    expect(tools).not.toContain("map-open");
    expect(tools).toContain('id="tour-toggle"');
    expect(tools).toContain('id="settings-open"');
    expect(html).toContain('id="minimap"');
  });
});
