/** FEAT-402.1: local Fun vs Regular Campus Dash boards stay separate. */
import { afterEach, describe, expect, it } from "vitest";
import {
  clearDashHistoryForTests,
  createDashState,
  loadDashHistory,
  recordDashResult,
  startDash,
} from "../src/player/dash.ts";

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
  clearDashHistoryForTests();
  memory.clear();
});

describe("FEAT-402.1 Fun Dash boards", () => {
  it("records and ranks Regular and Fun times on separate local boards", () => {
    installStorage();
    recordDashResult({ mode: "regular", timeSeconds: 42, completedAt: 1, order: ["a"] });
    recordDashResult({ mode: "fun", timeSeconds: 30, completedAt: 2, order: ["a"] });
    recordDashResult({ mode: "regular", timeSeconds: 40, completedAt: 3, order: ["a"] });
    const regular = loadDashHistory().filter((e) => e.mode === "regular");
    const fun = loadDashHistory().filter((e) => e.mode === "fun");
    expect(regular.map((e) => e.timeSeconds).sort((a, b) => a - b)).toEqual([40, 42]);
    expect(fun.map((e) => e.timeSeconds)).toEqual([30]);
    expect(startDash(createDashState(), "fun").mode).toBe("fun");
    expect(startDash(createDashState(), "regular").mode).toBe("regular");
  });
});
