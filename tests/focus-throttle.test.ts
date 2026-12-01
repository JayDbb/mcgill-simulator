/** FEAT-106.6: idle / unfocused frame throttle. */
import { describe, expect, it } from "vitest";
import {
  UNFOCUSED_FRAME_CAP,
  effectiveFrameCap,
  isPageThrottled,
} from "../src/ui/focusThrottle.ts";

describe("FEAT-106.6 focus throttle", () => {
  it("throttles when hidden or unfocused", () => {
    expect(isPageThrottled(false, true)).toBe(false);
    expect(isPageThrottled(true, true)).toBe(true);
    expect(isPageThrottled(false, false)).toBe(true);
  });

  it("caps uncapped and 60 fps to 30 while throttled", () => {
    expect(effectiveFrameCap(60, false)).toBe(60);
    expect(effectiveFrameCap(0, false)).toBe(0);
    expect(effectiveFrameCap(60, true)).toBe(UNFOCUSED_FRAME_CAP);
    expect(effectiveFrameCap(0, true)).toBe(UNFOCUSED_FRAME_CAP);
    expect(effectiveFrameCap(30, true)).toBe(30);
  });
});
