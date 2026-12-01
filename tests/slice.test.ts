/** PERF-101.5: long builds are written as steps that can run in one go or in time slices. */
import { describe, expect, it } from "vitest";
import { finish, sliced, type Steps } from "../src/core/slice.ts";

function* counting(log: string[], count: number): Steps<number> {
  let sum = 0;
  for (let i = 0; i < count; i++) {
    log.push(`step${i}`);
    sum += i;
    yield;
  }
  return sum;
}

describe("finish", () => {
  it("runs every step at once and returns the result", () => {
    const log: string[] = [];
    expect(finish(counting(log, 5))).toBe(10);
    expect(log).toHaveLength(5);
  });
});

describe("sliced", () => {
  it("returns the same result as finish", async () => {
    expect(await sliced(counting([], 5))).toBe(10);
  });

  it("gives the event loop a turn once a slice has used its budget, not before", async () => {
    const log: string[] = [];
    let clock = 0;
    // Every step costs 4 ms, so a 10 ms budget allows three steps per slice.
    const steps = (function* (): Steps<void> {
      for (let i = 0; i < 7; i++) {
        log.push(`step${i}`);
        clock += 4;
        yield;
      }
    })();
    const turns: string[] = [];
    const yieldNow = (): Promise<void> => {
      turns.push(`yield after ${log.length}`);
      return Promise.resolve();
    };
    await sliced(steps, 10, () => clock, yieldNow);
    expect(turns).toEqual(["yield after 3", "yield after 6"]);
  });

  it("does not yield for work that fits one slice", async () => {
    let turns = 0;
    await sliced(counting([], 20), 1000, () => 0, () => { turns++; return Promise.resolve(); });
    expect(turns).toBe(0);
  });

  it("passes a step's error to the caller", async () => {
    const failing = (function* (): Steps<void> {
      yield;
      throw new Error("boom");
    })();
    await expect(sliced(failing)).rejects.toThrow("boom");
  });
});
