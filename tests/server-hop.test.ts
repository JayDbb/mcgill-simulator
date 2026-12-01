/** FEAT-304 / TEST-301.2: hop validation and ranking. */
import { describe, expect, it } from "vitest";
import { HopLeaderboard, validateHopRun } from "../server/hop.ts";
import { DASH_CHECKPOINTS } from "../src/player/dash.ts";

const checkpoints = DASH_CHECKPOINTS.map((c) => c.id);
const user = { publicId: "u".repeat(22), displayName: "Runner" };

describe("FEAT-304 hop board", () => {
  it("accepts plausible Regular runs and ranks them", () => {
    const now = Date.now();
    const board = new HopLeaderboard(() => now);
    board.submit(user, {
      mode: "regular",
      durationMs: 120_000,
      checkpoints,
      startedAt: now - 120_000,
      finishedAt: now,
    });
    board.submit({ publicId: "v".repeat(22), displayName: "Fast" }, {
      mode: "regular",
      durationMs: 40_000,
      checkpoints,
      startedAt: now - 40_000,
      finishedAt: now,
    });
    expect(board.list("regular").map((r) => r.name)).toEqual(["Fast", "Runner"]);
  });

  it("rejects forged or incomplete runs", () => {
    const now = Date.now();
    expect(() => validateHopRun({
      mode: "regular",
      durationMs: 5_000,
      checkpoints,
      startedAt: now - 5_000,
      finishedAt: now,
    }, now)).toThrow();
    expect(() => validateHopRun({
      mode: "regular",
      durationMs: 40_000,
      checkpoints: checkpoints.slice(0, 2),
      startedAt: now - 40_000,
      finishedAt: now,
    }, now)).toThrow();
  });
});
