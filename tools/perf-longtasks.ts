/**
 * PERF-101.5: which code runs inside each long main-thread task while the game loads? A cold load of
 * the production build with Chrome's sampling CPU profiler, the long-animation-frame entries and the
 * game's own performance measures. Each task over MIN_MS is printed with its heaviest functions (self
 * time), so a task can be split where the time really goes.
 *
 * With CHANGES=1 it then presses Play and makes the changes a player can (time of day, weather, season,
 * quality, photo mode), two and a half seconds apart, and lists the long tasks after each.
 *
 * Usage: `npm run perf:longtasks` (builds first; `vite build --minify false` first gives function names
 * instead of letters). Environment: CHANGES=1, BUILD=1 (press Play and wait for the whole campus), LOAD=full
 * (the world made before Play; progressive by default), GPU=nvidia, RUNS (default 2),
 * MIN_MS (default 50), TOP (functions per task, default 4), TAG. The first run of a cold browser is
 * slower than the rest and is kept. A software renderer stops the run.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { assertRealGpu, GPU, load1, newPage, open } from "./perf/browser.ts";
import { attribute, type CpuProfile } from "./perf/profile.ts";

const RUNS = Number(process.env.RUNS ?? 2);
const MIN_MS = Number(process.env.MIN_MS ?? 50);
const TOP = Number(process.env.TOP ?? 4);

interface Loaf {
  at: number;
  ms: number;
  scripts: string[];
}

const machine = await open();
const out: unknown[] = [];
try {
  for (let run = 0; run < RUNS; run++) {
    const before = load1();
    const { context, page } = await newPage(machine, 1920, 1080, { quality: "auto", frameCap: 60, reducedMotion: false, showFps: false, highContrast: false, lifeDensity: "auto" });
    await page.addInitScript(() => {
      const loaf: Loaf[] = [];
      (window as unknown as { __loaf: Loaf[] }).__loaf = loaf;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { startTime: number; duration: number; scripts: { sourceFunctionName: string; invoker: string; duration: number }[] }[]) {
          loaf.push({ at: e.startTime, ms: e.duration, scripts: e.scripts.map((s) => `${s.invoker || s.sourceFunctionName} ${Math.round(s.duration)}ms`) });
        }
      }).observe({ type: "long-animation-frame", buffered: true });
    });
    const cdp = await context.newCDPSession(page);
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 250 });
    await cdp.send("Performance.enable");
    await cdp.send("Profiler.start");
    await page.goto(`${machine.url}?load=${process.env.LOAD ?? "progressive"}`);
    await page.waitForFunction(() => {
      const button = document.getElementById("play") as HTMLButtonElement | null;
      return !!button && !button.disabled;
    }, undefined, { timeout: 120_000, polling: "raf" });
    const playReadyMs = await page.evaluate(() => performance.now());
    await page.waitForTimeout(1500);
    if (process.env.BUILD) {
      // PERF-506: press Play and wait for the rest of the campus to be built, so its tasks are listed too.
      await page.locator("#play").click();
      await page.waitForFunction(() => (window.__sim?.snapshot().world.built ?? false), undefined, { timeout: 180_000, polling: 250 });
    }
    if (process.env.CHANGES) {
      await page.locator("#play").click();
      await page.locator("#minimap").waitFor({ state: "visible", timeout: 30_000 });
      await page.locator("body[data-props]").waitFor({ state: "attached", timeout: 60_000 });
      await page.waitForTimeout(2500);
      const select = async (id: string, value: string): Promise<void> => {
        await page.locator(`#${id}`).selectOption(value);
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      };
      const quality = async (value: string): Promise<void> => {
        await page.keyboard.press("Escape");
        await page.locator('#settings-tabs [data-tab="display"]').click();
        await page.locator("#quality").selectOption(value);
        await page.locator("#settings-resume").click();
      };
      const changes: [string, () => Promise<void>][] = [
        ["time day", () => select("hud-time", "day")], ["weather rain", () => select("hud-weather", "rain")],
        ["season summer", () => select("hud-season", "summer")], ["weather clear", () => select("hud-weather", "clear")],
        ["season autumn", () => select("hud-season", "autumn")], ["season winter", () => select("hud-season", "winter")],
        ["weather snow", () => select("hud-weather", "snow")], ["time night", () => select("hud-time", "night")],
        ["quality medium", () => quality("medium")], ["quality low", () => quality("low")], ["quality high", () => quality("high")],
        ["photo open", async () => { await page.keyboard.press("KeyY"); }],
        ["photo close", async () => { await page.locator("#photo-close").click(); }],
      ];
      for (const [name, change] of changes) {
        await page.evaluate((label) => performance.mark(`step:${label}`), name);
        await change();
        await page.waitForTimeout(2500);
      }
    }
    assertRealGpu(await page.evaluate(() => window.__perf.renderer()));
    // Both clocks read together, to put the profile's microseconds on the page's milliseconds.
    const now = await page.evaluate(() => performance.now());
    const metrics = (await cdp.send("Performance.getMetrics")).metrics;
    const stamp = metrics.find((m) => m.name === "Timestamp")!.value * 1e6;
    const { profile } = (await cdp.send("Profiler.stop")) as { profile: CpuProfile };
    const data = await page.evaluate(() => ({
      tasks: window.__perf.longTasks.slice(),
      loaf: (window as unknown as { __loaf: Loaf[] }).__loaf,
      marks: performance.getEntriesByType("mark").filter((m) => m.name.startsWith("step:")).map((m) => ({ name: m.name.slice(5), at: m.startTime })),
      measures: performance.getEntriesByType("measure").map((m) => ({ name: m.name, at: m.startTime, ms: m.duration })),
    }));
    const marks = data.marks;
    const offset = stamp - now * 1000;
    console.log(`\n## Run ${run + 1}, load ${before}, play-ready ${Math.round(playReadyMs)} ms, ${GPU}`);
    const rows = attribute(profile, offset, data.tasks.filter((t) => t.ms >= MIN_MS), TOP);
    for (const row of rows) {
      const inside = data.measures.filter((m) => m.at < row.at + row.ms && m.at + m.ms > row.at && m.ms > 20).map((m) => m.name);
      const step = data.measures.length ? marks.filter((m) => m.at <= row.at).at(-1) : undefined;
      const frame = data.loaf.find((f) => Math.abs(f.at - row.at) < 20);
      console.log(`${String(Math.round(row.at)).padStart(6)} ms  ${String(Math.round(row.ms)).padStart(4)} ms  ${row.top.map((t) => `${t.name} ${t.ms}`).join(" | ")}${inside.length ? `  [in ${inside.join(", ")}]` : ""}${step && process.env.CHANGES ? `  [after ${step.name}]` : ""}${process.env.INCLUSIVE ? `\n         under: ${row.inclusive.map((t) => `${t.name} ${t.ms}`).join(" | ")}` : ""}${frame ? `  [frame: ${frame.scripts.slice(0, 2).join("; ")}]` : ""}`);
    }
    out.push({ run, before, playReadyMs, rows, measures: data.measures });
    await context.close();
  }
} finally {
  await machine.close();
}
mkdirSync("artifacts/perf", { recursive: true });
writeFileSync(`artifacts/perf/longtasks-${GPU}${process.env.TAG ? `-${process.env.TAG}` : ""}.json`, JSON.stringify(out, null, 1));
