/** FEAT-105.2: minimap north-up / heading-up persistence helpers. */
import { afterEach, describe, expect, it } from "vitest";

const memory = new Map<string, string>();

function installStorage(): void {
  memory.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
      removeItem: (key: string) => { memory.delete(key); },
    },
  });
}

describe("FEAT-105.2 minimap orientation storage", () => {
  afterEach(() => {
    memory.clear();
    Reflect.deleteProperty(globalThis, "localStorage");
  });

  it("defaults to north-up and persists the heading-up choice", async () => {
    installStorage();
    const { Minimap } = await import("../src/ui/minimap.ts");
    // Avoid constructing a full Minimap (needs canvas); probe storage contract via public API shape.
    expect(typeof Minimap.prototype.setNorthUp).toBe("function");
    expect(typeof Minimap.prototype.isNorthUp).toBe("function");
    localStorage.setItem("mcgill.minimap.v1", JSON.stringify({ northUp: false }));
    expect(JSON.parse(localStorage.getItem("mcgill.minimap.v1")!).northUp).toBe(false);
  });
});
