/**
 * PERF-503: triangles, draw calls and share of the scene of every hand-built landmark, in total and
 * at the five fixed review poses. Exact, no GPU timing. Budgets: docs/performance-budgets.md.
 *
 *   npm run landmarks:tris                 the table (CPU only, a few seconds)
 *   SCENE=1 npm run landmarks:tris         also draws the five poses in headless Chrome (needs `npm run build`)
 *                                          and records the whole-scene triangles in tests/golden/scene-triangles.json
 *   JSON=1 npm run landmarks:tris          the numbers as JSON
 */
import { writeFileSync } from "node:fs";
import { loadRealWorld } from "../tests/helpers.ts";
import { POSES } from "../src/render/poses.ts";
import { measureLandmarks } from "./landmark-budget.ts";
import { installProbe } from "./perf/probe.ts";
import { open } from "./perf/browser.ts";

export const SCENE_FILE = "tests/golden/scene-triangles.json";

export interface SceneRecord {
  /** Whole-scene triangles and draw calls drawn in one frame at the pose (max over the frames sampled). */
  triangles: number;
  draws: number;
  /** Buildings-mesh triangles in drawn cells at the same build, so the rest of the scene is the difference. */
  buildings: number;
}

async function drawScene(): Promise<Record<string, { triangles: number; draws: number }>> {
  const machine = await open();
  const found: Record<string, { triangles: number; draws: number }> = {};
  try {
    for (const name of Object.keys(POSES)) {
      const page = await machine.browser.newPage({ viewport: { width: 1280, height: 720 } });
      await page.addInitScript(installProbe);
      await page.goto(`${machine.url}?pose=${name}`);
      await page.locator("body[data-pose-ready]").waitFor({ timeout: 120_000 });
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.__perf.start());
      await page.waitForFunction(() => window.__perf.count() >= 10, undefined, { timeout: 120_000, polling: 100 });
      const frames = await page.evaluate(() => window.__perf.stop());
      found[name] = { triangles: Math.max(...frames.triangles), draws: Math.max(...frames.draws) };
      await page.close();
    }
  } finally {
    await machine.close();
  }
  return found;
}

const world = await loadRealWorld();
const measure = measureLandmarks(world);
const poseNames = Object.keys(POSES);
let scene: Record<string, SceneRecord> | null = null;
if (process.env.SCENE === "1") {
  const drawn = await drawScene();
  scene = Object.fromEntries(poseNames.map((p) => [p, { ...drawn[p]!, buildings: measure.poses[p]!.buildings }]));
  writeFileSync(SCENE_FILE, `${JSON.stringify(scene, null, 2)}\n`);
}

if (process.env.JSON === "1") {
  console.log(JSON.stringify({ ...measure, scene }, null, 2));
} else {
  const rows = [...measure.rows].sort((a, b) => b.triangles - a.triangles);
  const head = ["landmark", "tier", "triangles", "cells", "adds", ...poseNames.map((p) => `${p} (tris, %buildings)`)];
  console.log(head.join(" | "));
  const pct = (a: number, b: number): string => (b ? `${((a / b) * 100).toFixed(1)}%` : "-");
  for (const r of rows) {
    console.log([r.name, r.tier, r.triangles, r.cells, r.addedDraws,
      ...poseNames.map((p) => `${r.inView[p]} ${pct(r.inView[p]!, measure.poses[p]!.buildings)}`)].join(" | "));
  }
  console.log(["TOTAL", "", measure.total, "", rows.reduce((s, r) => s + r.addedDraws, 0),
    ...poseNames.map((p) => `${measure.poses[p]!.landmarks} ${pct(measure.poses[p]!.landmarks, measure.poses[p]!.buildings)}`)].join(" | "));
  console.log("");
  console.log("pose | buildings mesh tris in view | its draws | landmark tris in view | whole scene tris (SCENE=1 run) | landmark share of scene");
  const recorded = scene ?? null;
  for (const p of poseNames) {
    const m = measure.poses[p]!;
    const s = recorded?.[p];
    console.log([p, m.buildings, m.buildingDraws, m.landmarks, s ? s.triangles : "n/a", s ? pct(m.landmarks, s.triangles) : "n/a"].join(" | "));
  }
  const byTier = (t: string): string => {
    const set = rows.filter((r) => r.tier === t);
    return `${t}: ${set.length} landmarks, ${set.reduce((s, r) => s + r.triangles, 0)} triangles, largest ${Math.max(...set.map((r) => r.triangles))}`;
  };
  console.log("");
  for (const t of ["hero", "medium", "minor"]) console.log(byTier(t));
  console.log("All landmarks share the one buildings mesh and material: they add 0 meshes and 0 materials; 'adds' counts cells holding only their triangles.");
}
