/** UX-203: Left Arrow must register as the left strafe action during play. */
import { describe, expect, it } from "vitest";
import { Input } from "../src/player/input.ts";

function fakeWindow(): Window & EventTarget {
  return new EventTarget() as unknown as Window & EventTarget;
}

function dispatchKey(target: EventTarget, code: string, eventTarget: EventTarget = target): void {
  const event = new Event("keydown", { cancelable: true });
  Object.defineProperties(event, {
    code: { value: code },
    repeat: { value: false },
    metaKey: { value: false },
    ctrlKey: { value: false },
    altKey: { value: false },
    // Input reads event.target; override the EventTarget dispatch default.
    target: { value: eventTarget },
  });
  target.dispatchEvent(event);
}

describe("UX-203 left arrow strafe", () => {
  it("sets left down on ArrowLeft keydown during play", () => {
    const win = fakeWindow();
    const input = new Input(win);
    expect(input.isDown("left")).toBe(false);
    dispatchKey(win, "ArrowLeft");
    expect(input.isDown("left")).toBe(true);
    expect(input.axis("right", "left")).toBe(-1);
  });

  it("still records left when the event target is a focused button", () => {
    // Mirrors focus left on Enter Campus / HUD buttons after play starts.
    const win = fakeWindow();
    const input = new Input(win);
    const button = {
      closest(selector: string): unknown {
        return /button/.test(selector) ? button : null;
      },
    };
    // Force the HTMLElement branch that used to early-return on buttons.
    const Previous = globalThis.HTMLElement;
    class FakeHTMLElement {}
    Object.setPrototypeOf(button, FakeHTMLElement.prototype);
    (globalThis as { HTMLElement: typeof FakeHTMLElement }).HTMLElement = FakeHTMLElement;
    try {
      dispatchKey(win, "ArrowLeft", button as unknown as EventTarget);
      expect(input.isDown("left")).toBe(true);
    } finally {
      if (Previous) (globalThis as { HTMLElement: typeof Previous }).HTMLElement = Previous;
      else delete (globalThis as { HTMLElement?: unknown }).HTMLElement;
    }
  });

  it("ignores ArrowLeft while typing in a form field", () => {
    const win = fakeWindow();
    const input = new Input(win);
    const field = {
      closest(selector: string): unknown {
        return /input|select|textarea|contenteditable/.test(selector) ? field : null;
      },
    };
    const Previous = globalThis.HTMLElement;
    class FakeHTMLElement {}
    Object.setPrototypeOf(field, FakeHTMLElement.prototype);
    (globalThis as { HTMLElement: typeof FakeHTMLElement }).HTMLElement = FakeHTMLElement;
    try {
      dispatchKey(win, "ArrowLeft", field as unknown as EventTarget);
      expect(input.isDown("left")).toBe(false);
    } finally {
      if (Previous) (globalThis as { HTMLElement: typeof Previous }).HTMLElement = Previous;
      else delete (globalThis as { HTMLElement?: unknown }).HTMLElement;
    }
  });
});
