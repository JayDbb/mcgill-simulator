/** ART-110.2: controls hint fades after idle, wakes on activity. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { HelpHint } from "../src/ui/helpHint.ts";

function fakeElement(): HTMLElement {
  const classes = new Set<string>();
  return {
    classList: {
      add: (name: string) => {
        classes.add(name);
      },
      remove: (name: string) => {
        classes.delete(name);
      },
      contains: (name: string) => classes.has(name),
    },
  } as HTMLElement;
}

describe("ART-110.2 HelpHint", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("fades after five quiet seconds and clears on keydown", () => {
    vi.useFakeTimers();
    const element = fakeElement();
    const listeners = new Map<string, EventListener>();
    const root = {
      setTimeout: globalThis.setTimeout.bind(globalThis),
      clearTimeout: globalThis.clearTimeout.bind(globalThis),
      addEventListener: (type: string, handler: EventListener) => {
        listeners.set(type, handler);
      },
      removeEventListener: (type: string) => {
        listeners.delete(type);
      },
    } as unknown as Window;
    const hint = new HelpHint(element, root);
    hint.start();
    expect(element.classList.contains("is-faded")).toBe(false);
    vi.advanceTimersByTime(5_000);
    expect(element.classList.contains("is-faded")).toBe(true);
    listeners.get("keydown")?.(new Event("keydown"));
    expect(element.classList.contains("is-faded")).toBe(false);
    hint.stop();
  });
});
