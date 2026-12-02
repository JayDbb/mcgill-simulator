/**
 * PERF-101.4: a scripted, deterministic ten-minute session in headless Chrome with real keyboard
 * input (walk, sprint, jump, bike, sled, photo mode, weather and season changes, a quality change and
 * one context loss and restore), with frame times, long tasks, draw calls, triangles, memory and leak
 * checks per 30-second window. The script is tools/perf/script.ts; the teleport puts the player at
 * the start of each stretch of the fixed route, and held keys do the walking.
 *
 * Usage: `npm run perf:route` (builds first). Environment: QUALITY (high, medium or low at the start), GPU=nvidia (default is the machine's
 * default card, the Intel iGPU here), SIZE (1280x720), MINUTES (10; shorter runs are for trying the
 * tool, the script is cut at that time), LOAD_LIMIT (6), WAIT_MIN (5: minutes to wait for the load to fall under the limit before a run),
 * ATTEMPTS (2: a run whose 1-minute load went above the limit is repeated), TAG (added to the file names). Chrome is headless unless HEADED=1,
 * which opens a window: ask whoever is at the machine first. A software renderer stops the run.
 *
 * Writes artifacts/perf/route-<gpu>[-tag].json and .md. Forcing a garbage collection at each window
 * boundary (for the heap after GC) costs a few milliseconds in that frame.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import type { CDPSession, Page } from "playwright-core";
import type { SimSnapshot } from "../src/main.ts";
import { assertRealGpu, GPU, HEADLESS, intelClockMhz, load1, newPage, nvidiaMemory, open, play, powerProfile, watchForeignGpu, type Machine } from "./perf/browser.ts";
import { trend, windows, type Sample } from "./perf/leaks.ts";
import type { Frames } from "./perf/probe.ts";
import { fixedRoute } from "./perf/route.ts";
import { buildScript, DURATION_S, straightRuns, WINDOW_S, type Step } from "./perf/script.ts";
import { summary } from "./perf/stats.ts";

const [WIDTH, HEIGHT] = (process.env.SIZE ?? "1280x720").split("x").map(Number) as [number, number];
const SECONDS = Math.min(DURATION_S, Number(process.env.MINUTES ?? 10) * 60);
const LOAD_LIMIT = Number(process.env.LOAD_LIMIT ?? 6);
const ATTEMPTS = Number(process.env.ATTEMPTS ?? 2);
const COUNT = Math.ceil(SECONDS / WINDOW_S);
const mib = (bytes: number): number => Math.round((bytes / 1048576) * 10) / 10;
const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

interface SamplingNode {
  callFrame: { functionName: string; url: string; lineNumber: number };
  selfSize: number;
  children: SamplingNode[];
}

interface Reading {
  t: number;
  heapBeforeGcMiB: number;
  heapMiB: number;
  geometries: number;
  textures: number;
  programs: number;
  gpuContentMiB: number;
  textureMiB: number;
  vertexMiB: number;
  nvidiaMiB: number | null;
  load: number;
  /** Where the player is and what they are doing, to show that the keys moved the avatar. */
  at: { x: number; z: number; mode: string; mounted: boolean; sled: boolean; photo: boolean };
}

async function readings(page: Page, cdp: CDPSession, t: number, cardBefore: number | null, collect: boolean): Promise<Reading> {
  const heapOf = (): Promise<number> => page.evaluate(() => (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize);
  const before = collect ? await heapOf() : 0;
  if (collect) await cdp.send("HeapProfiler.collectGarbage");
  const heap = await heapOf();
  const info = await page.evaluate(() => {
    const s = window.__sim!.snapshot() as SimSnapshot;
    return { at: { x: Math.round(s.position.x), z: Math.round(s.position.z), mode: s.mode, mounted: s.mounted, sled: s.activity.sled !== null, photo: s.photo }, geometries: s.rendererMemory.geometries, textures: s.rendererMemory.textures, programs: s.programs, bytes: window.__perf.bytes() };
  });
  const card = nvidiaMemory();
  return {
    t,
    heapBeforeGcMiB: mib(before),
    heapMiB: mib(heap),
    geometries: info.geometries,
    textures: info.textures,
    programs: info.programs,
    gpuContentMiB: mib(info.bytes.textures + info.bytes.renderbuffers + info.bytes.buffers),
    textureMiB: mib(info.bytes.textures + info.bytes.renderbuffers),
    vertexMiB: mib(info.bytes.buffers),
    nvidiaMiB: GPU === "nvidia" && card !== null && cardBefore !== null ? card - cardBefore : null,
    load: load1(),
    at: info.at,
  };
}

async function perform(page: Page, step: Step, state: { refused: number; problems: string[] }): Promise<void> {
  switch (step.kind) {
    case "place":
      if (!(await page.evaluate(({ x, z, yaw }) => window.__sim!.place(x, z, yaw), step))) state.refused++;
      break;
    case "down":
      await page.keyboard.down(step.key);
      break;
    case "up":
      await page.keyboard.up(step.key);
      break;
    case "tap":
      await page.keyboard.press(step.key, { delay: 80 });
      break;
    case "select":
      await page.locator(`#${step.id}`).selectOption(step.value, { timeout: 5000 });
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      break;
    case "click":
      await page.locator(step.selector).click({ timeout: 5000 });
      break;
    case "quality":
      await page.keyboard.press("Escape");
      await page.locator('#settings-tabs [data-tab="display"]').click({ timeout: 5000 });
      await page.locator("#quality").selectOption(step.value, { timeout: 5000 });
      await page.locator("#settings-resume").click({ timeout: 5000 });
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      break;
    case "loseContext":
      // A lost context gives no extensions, so the one that restores it is kept first.
      await page.evaluate(() => {
        const ext = (document.getElementById("view") as HTMLCanvasElement).getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
        (window as unknown as { __lose: typeof ext }).__lose = ext;
        ext.loseContext();
      });
      break;
    case "restoreContext":
      await page.evaluate(() => (window as unknown as { __lose: { restoreContext(): void } }).__lose.restoreContext());
      break;
    case "mark":
      break;
  }
}

async function attempt(machine: Machine, script: Step[]) {
  const cardBefore = nvidiaMemory();
  const { context, page, problems } = await newPage(machine, WIDTH, HEIGHT, {
    quality: process.env.QUALITY ?? "high", frameCap: 60, reducedMotion: false, showFps: false, highContrast: false, lifeDensity: "auto",
  });
  await play(page, machine.url);
  const renderer = await page.evaluate(() => window.__perf.renderer());
  assertRealGpu(renderer);
  const cdp = await context.newCDPSession(page);
  await cdp.send("HeapProfiler.enable");
  const others = watchForeignGpu();
  const loadAtStart = load1();
  const clocks: number[] = [];
  const clockSampler = setInterval(() => clocks.push(intelClockMhz() ?? 0), 1000);
  const state = { refused: 0, problems: [] as string[] };
  const marks: { at: number; label: string }[] = [];
  const read: Reading[] = [];

  // HEAP_SAMPLING=1: where the objects still alive at the end were allocated (V8's sampling heap profiler).
  if (process.env.HEAP_SAMPLING) await cdp.send("HeapProfiler.startSampling", { samplingInterval: 8192 });
  await page.evaluate(() => window.__perf.start());
  const t0 = await page.evaluate(() => performance.now());
  const began = Date.now();
  read.push(await readings(page, cdp, 0, cardBefore, true));
  const driver = (async () => {
    for (const step of script.filter((s) => s.at <= SECONDS)) {
      await sleep(Math.max(0, began + step.at * 1000 - Date.now()));
      if (step.kind === "mark") marks.push({ at: step.at, label: step.label });
      try {
        await perform(page, step, state);
      } catch (error) {
        state.problems.push(`step at ${step.at} s (${step.kind}): ${(error as Error).message.split("\n")[0]}`);
      }
    }
  })();
  const sampler = (async () => {
    // A reading every 30 s with a collection first, and a cheap one (renderer counts) every 5 s between.
    for (let t = 5; t <= SECONDS; t += 5) {
      await sleep(Math.max(0, began + t * 1000 - Date.now()));
      read.push(await readings(page, cdp, t, cardBefore, t % WINDOW_S === 0));
    }
  })();
  await Promise.all([driver, sampler]);
  await sleep(Math.max(0, began + SECONDS * 1000 - Date.now()));
  for (const key of ["KeyW", "ShiftLeft", "KeyA", "KeyD"]) await page.keyboard.up(key);
  const frames: Frames = await page.evaluate(() => window.__perf.stop());
  const longTasks = await page.evaluate((since) => window.__perf.longTasks.filter((t) => t.at >= since).map((t) => ({ at: t.at - since, ms: t.ms })), t0);
  const otherGpu = others();
  let retained: { name: string; kiB: number }[] | null = null;
  if (process.env.HEAP_SAMPLING) {
    await cdp.send("HeapProfiler.collectGarbage");
    const { profile } = (await cdp.send("HeapProfiler.stopSampling")) as { profile: { head: SamplingNode } };
    const bytes = new Map<string, number>();
    const walk = (node: SamplingNode, path: string[]): void => {
      const f = node.callFrame;
      const here = [...path, `${f.functionName || "(anonymous)"} ${f.url.slice(f.url.lastIndexOf("/") + 1)}:${f.lineNumber + 1}`];
      if (node.selfSize) {
        // The innermost frame of the game's own code names the allocation.
        const key = here.filter((n) => !/^\(/.test(n)).slice(-3).join(" < ");
        bytes.set(key, (bytes.get(key) ?? 0) + node.selfSize);
      }
      for (const child of node.children) walk(child, here);
    };
    walk(profile.head, []);
    retained = [...bytes].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([name, b]) => ({ name, kiB: Math.round(b / 1024) }));
  }
  clearInterval(clockSampler);
  const loadAtEnd = load1();
  await context.close();

  const at = frames.at.map((a) => a - t0);
  const size = WINDOW_S * 1000;
  const by = <T>(values: readonly T[]): T[][] => windows(at, values, size, COUNT);
  const [intervals, draws, triangles, cpu] = [by(frames.intervals), by(frames.draws), by(frames.triangles), by(frames.cpu)];
  const longs = windows(longTasks.map((t) => t.at), longTasks.map((t) => t.ms), size, COUNT);
  const rows = Array.from({ length: COUNT }, (_, w) => {
    const end = read.find((r) => r.t === (w + 1) * WINDOW_S);
    const f = summary(intervals[w]!);
    return {
      window: `${w * WINDOW_S}-${(w + 1) * WINDOW_S}`,
      frames: intervals[w]!.length,
      frameMs: f && { p50: f.median, p95: f.p95, p99: f.p99, max: f.max },
      mainThreadMs: summary(cpu[w]!)?.p95 ?? null,
      longTasksOver50: longs[w]!.filter((ms) => ms > 50).length,
      longTasksOver100: longs[w]!.filter((ms) => ms > 100).length,
      longestTaskMs: Math.round(Math.max(0, ...longs[w]!)),
      drawCalls: { median: summary(draws[w]!)?.median ?? 0, max: Math.max(0, ...draws[w]!) },
      triangles: { median: summary(triangles[w]!)?.median ?? 0, max: Math.max(0, ...triangles[w]!) },
      heapAfterGcMiB: end?.heapMiB ?? null,
      geometries: end?.geometries ?? null,
      textures: end?.textures ?? null,
      programs: end?.programs ?? null,
      gpuContentMiB: end?.gpuContentMiB ?? null,
      nvidiaDeltaMiB: end?.nvidiaMiB ?? null,
      load: end?.load ?? null,
      events: marks.filter((m) => m.at >= w * WINDOW_S && m.at < (w + 1) * WINDOW_S).map((m) => m.label),
    };
  });

  const series = (pick: (r: Reading) => number | null): Sample[] =>
    read.filter((r) => r.t % WINDOW_S === 0 && pick(r) !== null).map((r) => ({ t: r.t, value: pick(r)! }));
  // Everything is built once by 330 s (each weather and season has been shown, and the sled used);
  // from there on the numbers should be flat. The second round of changes after the context loss
  // shows anything that is built again and again.
  const settle = 11;
  const leaks = SECONDS >= 240 ? {
    heapAfterGc: { ...trend(series((r) => r.heapMiB), { perMinute: 0.5, rise: 3, settle }), unit: "MiB" },
    geometries: { ...trend(series((r) => r.geometries), { perMinute: 0.5, rise: 3, settle }), unit: "count" },
    textures: { ...trend(series((r) => r.textures), { perMinute: 0.5, rise: 3, settle }), unit: "count" },
    programs: { ...trend(series((r) => r.programs), { perMinute: 0.5, rise: 3, settle }), unit: "count" },
    gpuContent: { ...trend(series((r) => r.gpuContentMiB), { perMinute: 0.5, rise: 3, settle }), unit: "MiB" },
  } : null;

  const all = summary(frames.intervals);
  return {
    renderer, size: `${WIDTH}x${HEIGHT}`, seconds: SECONDS,
    load: { start: loadAtStart, end: loadAtEnd, max: Math.max(loadAtStart, loadAtEnd, ...read.map((r) => r.load)) },
    otherGpuPercent: otherGpu, intelMhz: summary(clocks)?.median ?? null,
    refusedPlaces: state.refused,
  // Each distinct message once, with how often it came.
  problems: [...new Map([...state.problems, ...problems].map((p) => [p, 0])).keys()].map((p) => {
    const n = [...state.problems, ...problems].filter((q) => q === p).length;
    return n > 1 ? `${p} (x${n})` : p;
  }),
    whole: {
      frameMs: all, gpuMs: summary(frames.gpu), longTasksOver50: longTasks.filter((t) => t.ms > 50).length, longTasksOver100: longTasks.filter((t) => t.ms > 100).length,
      longTasks: longTasks.map((t) => ({ at: Math.round(t.at / 100) / 10, ms: Math.round(t.ms) })).filter((t) => t.ms > 50),
    },
    rows, leaks, readings: read, marks, retained,
  };
}

const machine = await open();
const attempts: Awaited<ReturnType<typeof attempt>>[] = [];
const route = await fixedRoute();
const script = buildScript(straightRuns(route));
const header = {
  gpu: GPU, headless: HEADLESS, browser: machine.browser.version(), powerProfile: powerProfile(), date: new Date().toISOString(),
  loadAtStart: load1(), loadLimit: LOAD_LIMIT, scriptSteps: script.length,
};
try {
  for (let n = 0; n < ATTEMPTS; n++) {
    // Wait (up to WAIT_MIN minutes) for the machine to quiet down before starting.
    for (let waited = 0; load1() > LOAD_LIMIT && waited < Number(process.env.WAIT_MIN ?? 5) * 60; waited += 15) await sleep(15_000);
    console.error(`attempt ${n + 1}: load ${load1()}, ${SECONDS} s`);
    const done = await attempt(machine, script);
    attempts.push(done);
    if (done.load.max <= LOAD_LIMIT) break;
    console.error(`load reached ${done.load.max} (limit ${LOAD_LIMIT}): ${n + 1 < ATTEMPTS ? "running again" : "no attempt left"}`);
  }
} finally {
  await machine.close();
}
// The attempt with the lowest load is the one reported; all of them are kept in the JSON.
const best = attempts.reduce((a, b) => (b.load.max < a.load.max ? b : a));
mkdirSync("artifacts/perf", { recursive: true });
const base = `artifacts/perf/route-${GPU}${process.env.TAG ? `-${process.env.TAG}` : ""}`;
writeFileSync(`${base}.json`, JSON.stringify({ ...header, reported: attempts.indexOf(best), attempts }, null, 2));

const f = (v: number | null | undefined): string => (v === null || v === undefined ? "n/a" : String(v));
const lines: string[] = [
  `### Scripted route (${best.renderer}), ${best.size}, ${best.seconds} s, ${process.env.QUALITY ?? "high"} at start`,
  "",
  `Load (1 min) ${best.load.start} at start, ${best.load.end} at end, highest ${best.load.max} (limit ${LOAD_LIMIT}${attempts.length > 1 ? `; ${attempts.length} attempts, quietest shown` : ""}); other programs on the Intel GPU ${best.otherGpuPercent}%; Intel clock median ${f(best.intelMhz)} MHz; power profile ${header.powerProfile}; refused teleports ${best.refusedPlaces}; problems ${best.problems.length}.`,
  "",
  "| Seconds | Frames | Frame p50 / p95 / p99 ms | Long > 50 / > 100 ms (longest) | Draws med / max | Triangles max | Heap after GC MiB | Geometries / textures / programs | GPU content MiB | Load | Events |",
  "|---|---:|---|---|---|---:|---:|---|---:|---:|---|",
  ...best.rows.map((r) => `| ${r.window} | ${r.frames} | ${r.frameMs ? `${r.frameMs.p50} / ${r.frameMs.p95} / ${r.frameMs.p99}` : "n/a"} | ${r.longTasksOver50} / ${r.longTasksOver100} (${r.longestTaskMs}) | ${r.drawCalls.median} / ${r.drawCalls.max} | ${r.triangles.max} | ${f(r.heapAfterGcMiB)} | ${f(r.geometries)} / ${f(r.textures)} / ${f(r.programs)} | ${f(r.gpuContentMiB)} | ${f(r.load)} | ${r.events.join("; ")} |`),
  "",
];
if (best.leaks) {
  lines.push("Growth from 330 s on (least-squares slope per minute; flagged only at 0.5 per minute and a rise of 3):", "");
  for (const [name, t] of Object.entries(best.leaks)) lines.push(`- ${name}: ${t.perMinute.toFixed(2)} ${t.unit}/min, rise ${Math.round(t.rise * 10) / 10}${t.leaking ? " **GROWING**" : ""}`);
  lines.push("");
}
if (best.retained) lines.push("Live objects at the end by allocation site (V8 sampling profiler, kiB):", "", ...best.retained.slice(0, 12).map((r) => `- ${r.kiB} kiB ${r.name}`), "");
if (best.problems.length) lines.push("Problems:", ...best.problems.map((p) => `- ${p}`), "");
writeFileSync(`${base}.md`, lines.join("\n"));
console.log(lines.join("\n"));
console.error(`wrote ${base}.json and .md`);
