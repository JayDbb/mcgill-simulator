/** FEAT-205.3–.4 name, look code, persistence. */
import { afterEach, describe, expect, it } from "vitest";
import {
  clampName,
  DEFAULT_CHARACTER,
  decodeLookCode,
  encodeLookCode,
  loadCharacterSettings,
  resetCharacterSettings,
  saveCharacterSettings,
} from "../src/ui/characterSettings.ts";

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

afterEach(() => {
  memory.clear();
});

describe("FEAT-205 character settings", () => {
  it("clamps names to 24 characters", () => {
    expect(clampName("  Hello campus explorer!!!!  ")).toBe("Hello campus explorer!!!");
    expect(clampName("x".repeat(40)).length).toBe(24);
  });

  it("round-trips look codes and persists settings", () => {
    installStorage();
    const saved = saveCharacterSettings({ ...DEFAULT_CHARACTER, name: "Jay", outfit: "teal" });
    expect(encodeLookCode(saved)).toBe("c.teal.Jay");
    expect(decodeLookCode("c.violet.Ada")).toEqual({ ...DEFAULT_CHARACTER, name: "Ada", outfit: "violet" });
    expect(loadCharacterSettings()).toEqual(saved);
    expect(resetCharacterSettings()).toEqual(DEFAULT_CHARACTER);
  });

  it("keeps ART-109.2 coat memory and honors ?coat=", () => {
    installStorage();
    localStorage.setItem("mcgill.outfit.v1", "mustard");
    expect(loadCharacterSettings()).toEqual({ ...DEFAULT_CHARACTER, outfit: "mustard" });
    expect(loadCharacterSettings("violet").outfit).toBe("violet");
    expect(localStorage.getItem("mcgill.outfit.v1")).toBe("violet");
  });
});
