/**
 * PERF-505: where does the load time go? Cold loads of the production build, each step's performance
 * measure (fetch, decode, terrain, buildings, landmark builds and their face culling, layers, collision,
 * chunks, warm-up, first frame) ranked by wall time and by its longest single task, with the long tasks
 * over 50 and 100 ms. Usage: `npm run build && node tools/perf-steps.ts` (RUNS, default 3; GPU=nvidia; TAG; LOAD=full
 * for the build that makes the whole world before Play, progressive by default).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { attribute, type CpuProfile } from "./perf/profile.ts";
import { assertRealGpu, GPU, load1, newPage, open } from "./perf/browser.ts";

const RUNS = Number(process.env.RUNS ?? 3);
const machine = await open();
const out: { run: number; load: number; playReadyMs: number; measures: { name: string; at: number; ms: number }[]; tasks: { at: number; ms: number }[] }[] = [];
try {
  for (let run = 0; run < RUNS; run++) {
    const before = load1();
    const { context, page } = await newPage(machine, 1920, 1080, { quality: "auto", frameCap: 60, reducedMotion: false, showFps: false, highContrast: false, lifeDensity: "auto" });
    const cdp = process.env.PROFILE ? await context.newCDPSession(page) : null;
    if (cdp) {
      await cdp.send("Profiler.enable");
      await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
      await cdp.send("Performance.enable");
      await cdp.send("Profiler.start");
    }
    await page.goto(`${machine.url}?load=${process.env.LOAD ?? "progressive"}`);
    const ready = await page.waitForFunction(() => {
      const button = document.getElementById("play") as HTMLButtonElement | null;
      return !!button && !button.disabled && performance.now();
    }, undefined, { timeout: 120_000, polling: "raf" });
    const playReadyMs = (await ready.jsonValue()) as number;
    await page.waitForTimeout(2000);
    assertRealGpu(await page.evaluate(() => window.__perf.renderer()));
    const data = await page.evaluate(() => ({
      measures: performance.getEntriesByType("measure").map((m) => ({ name: m.name, at: m.startTime, ms: m.duration })),
      tasks: window.__perf.longTasks.slice(),
    }));
    if (cdp) {
      // PROFILE=1: self and inclusive time of functions over the whole load (the first run is printed; PROFILE=all prints each).
      const now = await page.evaluate(() => performance.now());
      const stamp = (await cdp.send("Performance.getMetrics")).metrics.find((m) => m.name === "Timestamp")!.value * 1e6;
      const { profile } = (await cdp.send("Profiler.stop")) as { profile: CpuProfile };
      if (run === 0) writeFileSync(`artifacts/perf/steps-profile-${GPU}.cpuprofile`, JSON.stringify(profile));
      const [whole] = attribute(profile, stamp - now * 1000, [{ at: 0, ms: now }], 14);
      if (run === 0 || process.env.PROFILE === "all") console.log(`\nrun ${run + 1} self: ${whole!.top.map((t) => `${t.name} ${t.ms}`).join(" | ")}\n  inclusive: ${whole!.inclusive.map((t) => `${t.name} ${t.ms}`).join(" | ")}`);
    }
    out.push({ run, load: before, playReadyMs, ...data });
    await context.close();
  }
} finally {
  await machine.close();
}
mkdirSync("artifacts/perf", { recursive: true });
writeFileSync(`artifacts/perf/steps-${GPU}${process.env.TAG ? `-${process.env.TAG}` : ""}.json`, JSON.stringify(out, null, 1));

const median = (xs: number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
const kinds = new Map<string, number[][]>();
for (const r of out) {
  // Landmarks are grouped: `lm:*` and `cull:*` are summed per run, with the largest single one kept.
  const per = new Map<string, number[]>();
  for (const m of r.measures) {
    const key = m.name.startsWith("lm:") ? "landmarks build (sum)" : m.name.startsWith("cull:") ? "landmarks face culling (sum)" : m.name;
    (per.get(key) ?? per.set(key, []).get(key)!).push(m.ms);
    if (key !== m.name) {
      const one = m.name.startsWith("lm:") ? "landmark build (largest one)" : "face culling (largest one)";
      const list = per.get(one) ?? per.set(one, [0]).get(one)!;
      list[0] = Math.max(list[0]!, m.ms);
    }
  }
  for (const [key, list] of per) (kinds.get(key) ?? kinds.set(key, []).get(key)!).push(list);
}
console.log(`\nplay-ready ms per run: ${out.map((r) => Math.round(r.playReadyMs)).join(", ")} (load ${out.map((r) => r.load).join(", ")}), ${GPU}`);
const rows = [...kinds].map(([name, runs]) => ({
  name,
  wall: median(runs.map((l) => l.reduce((a, b) => a + b, 0))),
  longest: median(runs.map((l) => Math.max(...l))),
})).sort((a, b) => b.wall - a.wall);
console.log("\n| step | wall ms (median of runs) | longest single span ms |\n|---|---:|---:|");
for (const r of rows.slice(0, 25)) console.log(`| ${r.name} | ${r.wall.toFixed(0)} | ${r.longest.toFixed(0)} |`);
for (const r of out) {
  const over = (limit: number): number => r.tasks.filter((t) => t.ms > limit).length;
  console.log(`run ${r.run + 1}: tasks over 50 ms ${over(50)}, over 100 ms ${over(100)}, longest ${Math.round(Math.max(0, ...r.tasks.map((t) => t.ms)))} ms; tasks over 100 ms: ${r.tasks.filter((t) => t.ms > 100).map((t) => `${Math.round(t.at)}@${Math.round(t.ms)}`).join(" ")}`);
}
