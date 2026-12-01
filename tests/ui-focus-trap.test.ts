/** UX-102.1: focus trap API surface. */
import { describe, expect, it } from "vitest";
import { FocusTrap } from "../src/ui/focusTrap.ts";

describe("UX-102.1 focus trap", () => {
  it("exports activate and deactivate", () => {
    expect(typeof FocusTrap).toBe("function");
    expect(FocusTrap.prototype.activate).toBeTypeOf("function");
    expect(FocusTrap.prototype.deactivate).toBeTypeOf("function");
  });
});
