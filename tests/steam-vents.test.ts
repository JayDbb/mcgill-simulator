/** ART-111.3: winter steam vents. */
import { describe, expect, it } from "vitest";
import { collectSteamSites, createSteamState, stepSteam } from "../src/life/steamVents.ts";
import { box, flatWorld } from "./helpers.ts";

describe("ART-111.3 steam vents", () => {
  it("places vents on tall solid roofs and advances time", () => {
    const world = flatWorld([
      box("tall", -5, -5, 5, 5, 12),
      box("short", 20, 20, 24, 24, 3),
    ]);
    const sites = collectSteamSites(world, () => 0);
    expect(sites.length).toBeGreaterThan(0);
    expect(sites.every((s) => s.y > 8)).toBe(true);
    let state = createSteamState(sites, "low");
    expect(state.vents.length).toBeGreaterThan(0);
    expect(state.vents.length).toBeLessThanOrEqual(6);
    state = stepSteam(state, 1);
    expect(state.time).toBe(1);
  });

  it("creates no vents when density is off", () => {
    const world = flatWorld([box("tall", -5, -5, 5, 5, 12)]);
    const sites = collectSteamSites(world, () => 0);
    expect(createSteamState(sites, "off").vents).toHaveLength(0);
  });
});
