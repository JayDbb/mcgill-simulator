/** UX-101.7: settings sheet API surface. */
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
