/**
 * PERF-506: the progressive load, from the player's side. Cold loads of the production build with
 * `?load=progressive` (or LOAD=full for the build that makes the whole world first): when Play is enabled,
 * when the whole campus is built, the long tasks before and after Play, and the frame times between pressing
 * Play and the last ring (the world builds in the background then, and the player stands still).
 * Usage: `npm run build && node tools/perf-progressive.ts` (RUNS, default 3; GPU=nvidia; TAG; LOAD).
 * One run is one fresh browser context; `COLD=1` also starts a fresh browser for each (cold GPU process).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { assertRealGpu, GPU, load1, newPage, open, type Machine } from "./perf/browser.ts";

const RUNS = Number(process.env.RUNS ?? 3);
const MODE = process.env.LOAD ?? "progressive";
const quantile = (xs: number[], q: number): number => {
  if (!xs.length) return NaN;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]!;
};

interface Run {
  run: number;
  load: number;
  playReadyMs: number;
  doneMs: number | null;
  tasksBefore: { at: number; ms: number }[];
  tasksAfter: { at: number; ms: number }[];
  frames: { count: number; p50: number; p95: number; p99: number; max: number; cpuP95: number };
  /** The same for 8 seconds after the last ring, standing still: what the build is compared with. */
  steady: { count: number; p50: number; p95: number; p99: number; max: number };
  problems: string[];
  /** The spans of the rings and of ring 0's parts (name, start on the page's clock, wall ms). */
  rings: { name: string; at: number; ms: number }[];
}

let machine: Machine | null = null;
const out: Run[] = [];
try {
  for (let run = 0; run < RUNS; run++) {
    if (process.env.COLD && machine) {
      await machine.close();
      machine = null;
    }
    machine ??= await open();
    const before = load1();
    const { context, page, problems } = await newPage(machine, 1920, 1080, { quality: "auto", frameCap: 60, reducedMotion: false, showFps: false, highContrast: false, lifeDensity: "auto" });
    await page.goto(`${machine.url}?load=${MODE}`);
    const ready = await page.waitForFunction(() => {
      const button = document.getElementById("play") as HTMLButtonElement | null;
      return !!button && !button.disabled && performance.now();
    }, undefined, { timeout: 120_000, polling: "raf" });
    const playReadyMs = (await ready.jsonValue()) as number;
    assertRealGpu(await page.evaluate(() => window.__perf.renderer()));
    // As a player would: press Play at once and stand still while the rest of the campus is made.
    await page.evaluate(() => window.__perf.start());
    await page.locator("#play").click();
    const started = await page.evaluate(() => performance.now());
    await page.waitForFunction(() => (window.__sim?.snapshot().world.built ?? false), undefined, { timeout: 180_000, polling: 250 });
    const doneMs = await page.evaluate(() => performance.now());
    const frames = await page.evaluate(() => window.__perf.stop());
    await page.evaluate(() => window.__perf.start());
    await page.waitForTimeout(8000);
    const steadyFrames = await page.evaluate(() => window.__perf.stop());
    const tasks = await page.evaluate(() => window.__perf.longTasks.slice());
    const rings = await page.evaluate(() => performance.getEntriesByType("measure").filter((m) => /^(ring|ground:|layer:|step:|chunks|warm-up)/.test(m.name)).map((m) => ({ name: m.name, at: m.startTime, ms: m.duration })));
    const intervals = frames.intervals;
    out.push({
      run, load: before, playReadyMs, doneMs,
      tasksBefore: tasks.filter((t) => t.at < started),
      tasksAfter: tasks.filter((t) => t.at >= started),
      frames: { count: intervals.length, p50: quantile(intervals, 0.5), p95: quantile(intervals, 0.95), p99: quantile(intervals, 0.99), max: Math.max(0, ...intervals), cpuP95: quantile(frames.cpu, 0.95) },
      steady: { count: steadyFrames.intervals.length, p50: quantile(steadyFrames.intervals, 0.5), p95: quantile(steadyFrames.intervals, 0.95), p99: quantile(steadyFrames.intervals, 0.99), max: Math.max(0, ...steadyFrames.intervals) },
      problems, rings,
    });
    void started;
    await context.close();
  }
} finally {
  await machine?.close();
}
mkdirSync("artifacts/perf", { recursive: true });
writeFileSync(`artifacts/perf/progressive-${GPU}-${MODE}${process.env.TAG ? `-${process.env.TAG}` : ""}.json`, JSON.stringify(out, null, 1));

console.log(`\nmode ${MODE}, ${GPU}; load average before each run: ${out.map((r) => r.load).join(", ")}`);
console.log("\n| run | play-ready ms | whole campus ms | tasks >50 / >100 before Play | longest before | tasks >50 / >100 after Play | longest after | frames | p50 / p95 / p99 / max ms | cpu p95 ms | after the build: p50 / p95 / p99 / max ms | problems |\n|---|---:|---:|---|---:|---|---:|---:|---|---:|---|---|");
const over = (tasks: { ms: number }[], limit: number): number => tasks.filter((t) => t.ms > limit).length;
const longest = (tasks: { ms: number }[]): number => Math.round(Math.max(0, ...tasks.map((t) => t.ms)));
for (const r of out) {
  console.log(`| ${r.run + 1} | ${Math.round(r.playReadyMs)} | ${r.doneMs === null ? "?" : Math.round(r.doneMs)} | ${over(r.tasksBefore, 50)} / ${over(r.tasksBefore, 100)} | ${longest(r.tasksBefore)} | ${over(r.tasksAfter, 50)} / ${over(r.tasksAfter, 100)} | ${longest(r.tasksAfter)} | ${r.frames.count} | ${r.frames.p50.toFixed(1)} / ${r.frames.p95.toFixed(1)} / ${r.frames.p99.toFixed(1)} / ${r.frames.max.toFixed(1)} | ${r.frames.cpuP95.toFixed(1)} | ${r.steady.p50.toFixed(1)} / ${r.steady.p95.toFixed(1)} / ${r.steady.p99.toFixed(1)} / ${r.steady.max.toFixed(1)} | ${r.problems.length ? r.problems.join(" ; ").slice(0, 300) : "none"} |`);
}
for (const r of out) {
  console.log(`run ${r.run + 1} spans: ${r.rings.map((m) => `${m.name} ${Math.round(m.at)}+${Math.round(m.ms)}`).join(" | ")}`);
}
for (const r of out) {
  console.log(`run ${r.run + 1}: tasks over 100 ms after Play: ${r.tasksAfter.filter((t) => t.ms > 100).map((t) => `${Math.round(t.at)}@${Math.round(t.ms)}`).join(" ") || "none"}; before Play: ${r.tasksBefore.filter((t) => t.ms > 100).map((t) => `${Math.round(t.at)}@${Math.round(t.ms)}`).join(" ") || "none"}`);
}
