/** FEAT-206.1: virtual axes from the touch stick feed Input.axis. */
import { describe, expect, it } from "vitest";
import { Input } from "../src/player/input.ts";

function fakeWindow(): Window {
  return new EventTarget() as unknown as Window;
}

describe("FEAT-206.1 touch virtual input", () => {
  it("merges stick axes with keyboard downs", () => {
    const input = new Input(fakeWindow());
    expect(input.axis("forward", "back")).toBe(0);
    input.setVirtualAxis("forward", 0.5);
    expect(input.axis("forward", "back")).toBeCloseTo(0.5);
    input.setVirtualAxis("back", 0.2);
    expect(input.axis("forward", "back")).toBeCloseTo(0.3);
    input.setVirtualDown("jump", true);
    expect(input.isDown("jump")).toBe(true);
    let pressed = false;
    input.onPress("interact", () => {
      pressed = true;
    });
    input.triggerPress("interact");
    expect(pressed).toBe(true);
  });
});
