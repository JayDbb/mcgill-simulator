/** ART-116: downtown windows read as floors and bays, and the tallest towers have their own shapes. */
import { describe, expect, it } from "vitest";
import { litPlan, towers, type Rect } from "../src/render/layers/skyBackdrop.ts";
import { seeded } from "../src/render/layers/skyNoise.ts";

describe("lit window plan", () => {
  const plan = litPlan(30, 6, seeded(3), 0.25);

  it("is the same for the same seed", () => {
    expect(litPlan(30, 6, seeded(3), 0.25)).toEqual(plan);
  });

  it("leaves most floors dark and lights the rest in runs, not scattered cells", () => {
    let lit = 0, neighboured = 0;
    for (const row of plan) {
      row.forEach((on, b) => {
        if (!on) return;
        lit++;
        if (row[b - 1] || row[b + 1]) neighboured++;
      });
    }
    const share = lit / (30 * 6);
    expect(share).toBeGreaterThan(0.05);
    expect(share).toBeLessThan(0.4);
    // Random noise at this share would have about one lit neighbour in four.
    expect(neighboured / lit).toBeGreaterThan(0.6);
    const empty = plan.filter((row) => !row.some(Boolean)).length;
    expect(empty).toBeGreaterThan(8);
  });
});

describe("skyline silhouettes", () => {
  const rect: Rect = { minX: -700, minZ: -450, maxX: 300, maxZ: 280 };

  it("gives a few tall, well separated towers distinct outlines", () => {
    const list = towers(rect);
    const marked = list.filter((t) => ["crown", "needle", "stepped", "twin"].includes(t.style));
    expect(marked.length).toBeGreaterThanOrEqual(4);
    expect(new Set(marked.map((t) => t.style)).size).toBeGreaterThanOrEqual(4);
    const median = [...list].map((t) => t.top).sort((a, b) => a - b)[Math.floor(list.length / 2)]!;
    for (const t of marked) expect(t.top).toBeGreaterThan(median);
  });
});
