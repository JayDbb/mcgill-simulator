/** TEST-502.3 / FEAT-207: Campus Dash start, capture, abandon, history. */
import { afterEach, describe, expect, it } from "vitest";
import {
  DASH_ABANDON_HOLD,
  DASH_CAPTURE_RADIUS,
  clearDashHistoryForTests,
  createDashState,
  nearestOpenCheckpoint,
  recordDashResult,
  startDash,
  stepDash,
  type DashPoint,
} from "../src/player/dash.ts";

const points: DashPoint[] = [
  { id: "a", name: "A", x: 0, z: 0 },
  { id: "b", name: "B", x: 10, z: 0 },
  { id: "c", name: "C", x: 20, z: 0 },
];

afterEach(() => {
  clearDashHistoryForTests();
});

describe("Campus Dash run (TEST-502.3)", () => {
  it("starts from idle on H and captures in any order", () => {
    let dash = startDash(createDashState());
    expect(dash.phase).toBe("running");
    dash = stepDash(dash, points, 0, 0, false, 0.1);
    expect(dash.captured).toEqual(["a"]);
    dash = stepDash(dash, points, 20, 0, false, 0.1);
    expect(dash.captured).toEqual(["a", "c"]);
    dash = stepDash(dash, points, 10, 0, false, 0.1);
    expect(dash.phase).toBe("finished");
    expect(dash.order).toEqual(["a", "c", "b"]);
    expect(dash.resultTime).toBeGreaterThan(0);
  });

  it("abandons after holding H for 1.1 s", () => {
    let dash = startDash(createDashState());
    dash = stepDash(dash, points, 100, 100, true, DASH_ABANDON_HOLD / 2);
    expect(dash.phase).toBe("running");
    dash = stepDash(dash, points, 100, 100, true, DASH_ABANDON_HOLD);
    expect(dash.phase).toBe("abandoned");
  });

  it("reports the nearest open checkpoint beyond capture radius", () => {
    const dash = startDash(createDashState());
    const near = nearestOpenCheckpoint(dash, points, DASH_CAPTURE_RADIUS + 1, 0);
    expect(near?.point.id).toBe("a");
    expect(near?.distance).toBeGreaterThan(DASH_CAPTURE_RADIUS);
  });

  it("records local history newest-first capped at 20 per mode", () => {
    for (let i = 0; i < 25; i++) {
      recordDashResult({ mode: "regular", timeSeconds: i, completedAt: i, order: ["a"] });
    }
    const history = recordDashResult({
      mode: "regular",
      timeSeconds: 99,
      completedAt: 99,
      order: ["a", "b", "c"],
    });
    expect(history).toHaveLength(20);
    expect(history[0]?.timeSeconds).toBe(99);
    expect(history.every((e) => e.mode === "regular")).toBe(true);
  });
});
