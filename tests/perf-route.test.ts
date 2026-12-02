/** PERF-101.4: the arithmetic and the script of the ten-minute route report. */
import { describe, expect, it } from "vitest";
import { DURATION_S, WINDOW_S, buildScript, straightRuns, type Run } from "../tools/perf/script.ts";
import { trend, windows } from "../tools/perf/leaks.ts";

describe("trend", () => {
  const every = (n: number, at: (i: number) => number) => Array.from({ length: n }, (_, i) => ({ t: i * 30, value: at(i) }));

  it("calls a flat series steady, with noise", () => {
    const result = trend(every(20, (i) => 100 + (i % 2 ? 0.4 : -0.4)), { perMinute: 0.5, rise: 3 });
    expect(result.leaking).toBe(false);
    expect(Math.abs(result.perMinute)).toBeLessThan(0.1);
  });

  it("flags steady growth and reports it per minute", () => {
    // 2 units every 30 s is 4 a minute, 38 over the run.
    const result = trend(every(20, (i) => 100 + 2 * i), { perMinute: 0.5, rise: 3 });
    expect(result.leaking).toBe(true);
    expect(result.perMinute).toBeCloseTo(4, 5);
    expect(result.rise).toBe(38);
  });

  it("does not flag one step up that then holds (a rebuild), however large", () => {
    const result = trend(every(20, (i) => (i < 10 ? 100 : 160)), { perMinute: 0.5, rise: 3, settle: 10 });
    expect(result.leaking).toBe(false);
  });

  it("does not flag growth that stays under the rise it needs", () => {
    expect(trend(every(20, (i) => 100 + 0.1 * i), { perMinute: 0.01, rise: 3 }).leaking).toBe(false);
  });

  it("needs at least four samples", () => {
    expect(() => trend(every(3, () => 1), { perMinute: 1, rise: 1 })).toThrow();
  });
});

describe("windows", () => {
  it("puts each frame in its 30-second window and keeps empty windows", () => {
    const grouped = windows([0, 10_000, 29_999, 30_000, 95_000], [1, 2, 3, 4, 5], 30_000, 4);
    expect(grouped).toEqual([[1, 2, 3], [4], [], [5]]);
  });

  it("drops what falls beyond the last window", () => {
    expect(windows([0, 61_000], [1, 2], 30_000, 2)).toEqual([[1], []]);
  });
});

describe("script", () => {
  const runs: Run[] = Array.from({ length: 8 }, (_, i) => ({ x: i * 30, z: 0, yaw: 1.2, length: 25 + i }));
  const script = buildScript(runs);

  it("is the same every time", () => {
    expect(buildScript(runs)).toEqual(script);
  });

  it("lasts ten minutes in time order and never acts after its end", () => {
    expect(DURATION_S).toBe(600);
    expect(WINDOW_S).toBe(30);
    const times = script.map((s) => s.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[0]).toBe(0);
    expect(Math.max(...times)).toBeLessThanOrEqual(DURATION_S);
  });

  it("does everything the task asks for", () => {
    const kinds = new Set(script.map((s) => s.kind));
    for (const kind of ["place", "down", "up", "tap", "select", "click", "quality", "loseContext", "restoreContext"]) {
      expect(kinds, kind).toContain(kind);
    }
    const keys = (kind: string) => new Set(script.filter((s) => s.kind === kind).map((s) => (s as { key?: string }).key));
    expect(keys("down")).toContain("KeyW");
    expect(keys("down")).toContain("ShiftLeft");
    expect(keys("tap")).toContain("Space");
    expect(keys("tap")).toContain("KeyB");
    expect(keys("tap")).toContain("KeyL");
    expect(keys("tap")).toContain("KeyY");
    const selects = new Set(script.filter((s) => s.kind === "select").map((s) => (s as { id?: string }).id));
    expect([...selects].sort()).toEqual(["hud-season", "hud-time", "hud-weather"]);
    expect(script.filter((s) => s.kind === "loseContext")).toHaveLength(1);
    expect(script.filter((s) => s.kind === "restoreContext")).toHaveLength(1);
  });

  it("holds no key at the end", () => {
    const held = new Set<string>();
    for (const s of script) {
      if (s.kind === "down") held.add(s.key);
      if (s.kind === "up") held.delete(s.key);
    }
    expect([...held]).toEqual([]);
  });

  it("restores the context after it is lost, and not before", () => {
    const lose = script.find((s) => s.kind === "loseContext")!.at;
    const restore = script.find((s) => s.kind === "restoreContext")!.at;
    expect(restore).toBeGreaterThan(lose);
  });
});

describe("straightRuns", () => {
  it("merges a gentle bend and cuts at a corner", () => {
    // East 30 m in three pieces with a 5-degree wobble, then north 40 m.
    const route: [number, number][] = [[0, 0], [10, 0], [20, 0.9], [30, 0.9], [30, -39]];
    const runs = straightRuns(route, 20);
    expect(runs).toHaveLength(2);
    expect(runs[0]!.length).toBeCloseTo(30, 0);
    expect(runs[1]!.length).toBeCloseTo(39.9, 0);
    // Yaw 0 looks toward -z, so north is 0 and east is a quarter turn.
    expect(runs[0]!.yaw).toBeCloseTo(Math.PI / 2, 1);
    expect(runs[1]!.yaw).toBeCloseTo(0, 5);
  });

  it("folds a short stretch into the one before it", () => {
    const runs = straightRuns([[0, 0], [30, 0], [30, -5]], 20);
    expect(runs).toHaveLength(1);
    expect(runs[0]!.length).toBeCloseTo(35, 5);
  });
});
