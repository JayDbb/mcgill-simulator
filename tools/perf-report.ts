/**
 * PERF-501.1, PERF-101.4 and ART-102.5: frame times, draw calls and memory of the production build
 * on a real GPU. Usage: `npm run perf` (builds first), or `node tools/perf-report.ts [part...]`
 * after a build, with the parts `load`, `views` and `route` (all three by default).
 *
 *   load   cold start of a fresh page, transfer sizes, long tasks after Play is enabled.
 *   views  standing still at fixed spots, by window size, pixel look and quality.
 *   route  a fixed walk over mapped ways, with the working set and texture sizes after it.
 *
 * Chrome is headless unless HEADED=1, which opens visible windows: ask whoever is at the machine
 * first. Run on an idle machine, and not beside `npm run smoke`.
 * Environment: GPU=nvidia (default is the machine's default card), HEADED=1, QUALITIES, SIZES,
 * LOOKS, CULLS, CELLS, VIEWS (comma separated), ROUNDS, FRAMES, ROUTE_SPEED (m/s), ROUTE_MINUTES (repeat the
 * route for this long; PERF-101.4 asks for 10), TAG (added to the file name).
 * Writes artifacts/perf/<gpu>[-tag].json and prints Markdown tables. A software renderer stops the
 * run: its timings are not performance evidence. See data/reports/performance.md.
 */
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import type { Page } from "playwright-core";
import type { SimSnapshot } from "../src/main.ts";
import { assertRealGpu, GPU, HEADLESS, intelClockMhz, load1, newPage, nvidiaMemory, open, play, powerProfile, watchForeignGpu, type Machine } from "./perf/browser.ts";
import type { Frames } from "./perf/probe.ts";
import { fixedRoute, routeLength } from "./perf/route.ts";
import { along, summary } from "./perf/stats.ts";

const list = (name: string, fallback: string): string[] => (process.env[name] ?? fallback).split(",").filter(Boolean);
const SIZES = list("SIZES", "1280x720,1920x1080").map((size) => size.split("x").map(Number) as [number, number]);
const LOOKS = list("LOOKS", "on,off");
/** PERF-501.2: CULLS=on,off measures distance culling on and off (`?cull=0`). */
const CULLS = list("CULLS", "on");
/** PERF-501.2: CELLS="192;384;buildings:192,terrain:768" (separated by ;) measures other cell sizes (`?cell=`); 0 is the default. */
const CELLS = (process.env.CELLS ?? "0").split(";").filter(Boolean);
const QUALITIES = list("QUALITIES", "high,medium,low");
const ROUNDS = Number(process.env.ROUNDS ?? 1);
const FRAMES = Number(process.env.FRAMES ?? 240);
const WARMUP_MS = 700;
const ROUTE_SPEED = Number(process.env.ROUTE_SPEED ?? 12);
const ROUTE_MINUTES = Number(process.env.ROUTE_MINUTES ?? 0);
const parts = process.argv.slice(2).length ? process.argv.slice(2) : ["load", "views", "route"];

interface View {
  name: string;
  spot: { x: number; z: number; yaw: number };
  time: string;
  weather: string;
  season: string;
}

const dusk = { time: "dusk", weather: "snow", season: "winter" };
/** The open lawn, and the spots beside landmarks where the smoke survey counted the most calls. */
const LAWN = { x: -104, z: -50, yaw: 5.6 };
const LIBRARIES = { x: -74.4, z: 68.8, yaw: 5.5 };
const ALL_VIEWS: View[] = [
  { name: "spawn", spot: { x: 36.4, z: -17.5, yaw: 5.32 }, ...dusk },
  { name: "lawn", spot: LAWN, ...dusk },
  { name: "libraries", spot: LIBRARIES, ...dusk },
  { name: "mcintyre", spot: { x: -494, z: 150, yaw: 5.6 }, ...dusk },
  { name: "arts", spot: { x: -110.8, z: -151.5, yaw: 4.71 }, ...dusk },
  { name: "strathcona", spot: { x: -280, z: -370, yaw: 4.2 }, ...dusk },
  { name: "gates", spot: { x: 63.5, z: -48.4, yaw: 4.71 }, ...dusk },
  { name: "libraries-rain-autumn", spot: LIBRARIES, time: "day", weather: "rain", season: "autumn" },
  { name: "lawn-summer-clear", spot: LAWN, time: "day", weather: "clear", season: "summer" },
  { name: "lawn-summer-rain", spot: LAWN, time: "dusk", weather: "rain", season: "summer" },
  { name: "lawn-autumn-snow", spot: LAWN, time: "dusk", weather: "snow", season: "autumn" },
  { name: "libraries-night", spot: LIBRARIES, time: "night", weather: "clear", season: "winter" },
];
const VIEWS = process.env.VIEWS ? ALL_VIEWS.filter((view) => list("VIEWS", "").includes(view.name)) : ALL_VIEWS;

const mib = (bytes: number): number => Math.round((bytes / 1048576) * 10) / 10;
const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const display = (quality: string, frameCap = 0): Record<string, unknown> =>
  // Uncapped, so that a frame interval shows what the machine manages against the display's refresh.
  ({ quality, frameCap, reducedMotion: false, showFps: false, highContrast: false, lifeDensity: "auto" });

function summarize(frames: Frames) {
  return {
    frameMs: summary(frames.intervals),
    cpuMs: summary(frames.cpu),
    gpuMs: summary(frames.gpu),
    drawCalls: Math.max(0, ...frames.draws),
    triangles: Math.max(0, ...frames.triangles),
  };
}

async function record(page: Page, frames: number): Promise<Frames> {
  await page.evaluate(() => window.__perf.start());
  await page.waitForFunction((wanted) => window.__perf.count() >= wanted, frames, { timeout: 180_000, polling: 100 });
  return page.evaluate(() => window.__perf.stop());
}

/** Proportional set size of a process in bytes (Linux), shared pages divided among their users. */
function pss(pid: number): number {
  try {
    const found = readFileSync(`/proc/${pid}/smaps_rollup`, "utf8").match(/^Pss:\s+(\d+) kB/m);
    return found ? Number(found[1]) * 1024 : 0;
  } catch {
    return 0;
  }
}

/** Call with one page open. The heap is collected first, so garbage is not counted. */
async function memory(machine: Machine, page: Page, cardBefore: number | null) {
  const session = await page.context().newCDPSession(page);
  await session.send("HeapProfiler.collectGarbage");
  const browserSession = await machine.browser.newBrowserCDPSession();
  const { processInfo } = (await browserSession.send("SystemInfo.getProcessInfo")) as { processInfo: { type: string; id: number }[] };
  const bytesOf = (type: string): number[] => processInfo.filter((p) => p.type === type).map((p) => pss(p.id));
  const heap = await page.evaluate(() => (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize);
  const content = await page.evaluate(() => window.__perf.bytes());
  const card = nvidiaMemory();
  await session.detach();
  await browserSession.detach();
  return {
    jsHeapMiB: mib(heap),
    // The largest renderer is the game's tab.
    tabMiB: mib(Math.max(0, ...bytesOf("renderer"))),
    gpuProcessMiB: mib(bytesOf("GPU").reduce((a, b) => a + b, 0)),
    textureMiB: mib(content.textures),
    renderbufferMiB: mib(content.renderbuffers),
    vertexBufferMiB: mib(content.buffers),
    nvidiaDeltaMiB: GPU === "nvidia" && card !== null && cardBefore !== null ? card - cardBefore : null,
  };
}

function transferSizes() {
  const gz = (path: string): number => gzipSync(readFileSync(path), { level: 9 }).length;
  const game = readdirSync("dist/assets").filter((name) => /^(main|style)-.*\.(js|css)$|decode\.worker.*\.js$/.test(name));
  return {
    jsCssGzipMiB: Math.round((game.reduce((sum, name) => sum + gz(`dist/assets/${name}`), 0) / 1048576) * 1000) / 1000,
    worldPackMiB: Math.round((statSync("dist/data/pack/world.pack.gz").size / 1048576) * 100) / 100,
    propsGzipMiB: Math.round((gz("dist/data/props.json") / 1048576) * 100) / 100,
  };
}

async function loadPart(machine: Machine) {
  const runs = [];
  for (let run = 0; run < 3; run++) {
    const before = load1();
    const { context, page, problems } = await newPage(machine, 1920, 1080, display("auto", 60));
    const playReadyMs = await play(page, machine.url);
    await page.waitForTimeout(3000);
    const first = await page.evaluate(() => ({
      titlePaintMs: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null,
      longTasks: window.__perf.longTasks,
    }));
    const stages = (await snapshot(page)).stages;
    runs.push({
      load: before,
      titlePaintMs: first.titlePaintMs,
      playReadyMs: Math.round(playReadyMs),
      longTasksBeforePlayReady: first.longTasks.filter((t) => t.at < playReadyMs).map((t) => Math.round(t.ms)),
      longTasksAfterPlayReady: first.longTasks.filter((t) => t.at >= playReadyMs).map((t) => ({ at: Math.round(t.at - playReadyMs), ms: Math.round(t.ms) })),
      // After the title first shows, as the budget words it.
      longTasksAfterTitle: first.longTasks.filter((t) => t.at >= (first.titlePaintMs ?? 0) && t.ms > 100).map((t) => Math.round(t.ms)),
      stages,
      problems,
    });
    await context.close();
  }
  return { transfer: transferSizes(), runs };
}

async function viewsPart(machine: Machine) {
  const rows = [];
  let renderer = "";
  for (let round = 0; round < ROUNDS; round++) {
    for (const [width, height] of SIZES) {
      for (const quality of QUALITIES) {
        // Alternate the order so that drift hits both settings alike.
        for (const look of round % 2 ? [...LOOKS].reverse() : LOOKS) for (const cull of round % 2 ? [...CULLS].reverse() : CULLS) for (const cell of round % 2 ? [...CELLS].reverse() : CELLS) {
          const { context, page, problems } = await newPage(machine, width, height, display(quality));
          await play(page, `${machine.url}?pixel=${look}${cull === "off" ? "&cull=0" : ""}${cell !== "0" ? `&cell=${cell}` : ""}`);
          renderer = await page.evaluate(() => window.__perf.renderer());
          assertRealGpu(renderer);
          for (const view of VIEWS) {
            const placed = await page.evaluate(({ x, z, yaw }) => window.__sim!.place(x, z, yaw), view.spot);
            // The spawn cannot be teleported onto from itself; every other spot must take the player.
            if (!placed && view.name !== "spawn") throw new Error(`Cannot stand at ${view.name}`);
            for (const id of ["time", "weather", "season"] as const) await page.locator(`#hud-${id}`).selectOption(view[id]);
            await page.waitForFunction((season) => document.body.dataset.treeSeason === season, view.season);
            await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
            await page.waitForTimeout(WARMUP_MS);
            const before = load1();
            const clocks: number[] = [];
            const sampler = setInterval(() => clocks.push(intelClockMhz() ?? 0), 100);
            const others = watchForeignGpu();
            const frames = await record(page, FRAMES);
            const otherGpu = others();
            clearInterval(sampler);
            const now = await snapshot(page);
            const canvas = await page.locator("#view").evaluate((c: HTMLCanvasElement) => `${c.width}x${c.height}`);
            rows.push({
              round, size: `${width}x${height}`, quality, look, cull, cell, view: view.name, canvas, load: before,
              intelMhz: summary(clocks)?.median ?? null, otherGpu,
              chunks: now.chunks, ...summarize(frames),
              raw: { intervals: frames.intervals, cpu: frames.cpu, gpu: frames.gpu },
            });
          }
          const content = await page.evaluate(() => window.__perf.bytes());
          console.error(`${width}x${height} ${quality} look ${look} cull ${cull}: done, load ${load1()}, textures ${mib(content.textures)} MiB, renderbuffers ${mib(content.renderbuffers)} MiB`);
          if (problems.length) console.error(problems.join("\n"));
          await context.close();
        }
      }
    }
  }
  return { renderer, rows };
}

async function routePart(machine: Machine) {
  const route = await fixedRoute();
  const length = routeLength(route);
  const runs = [];
  for (const [width, height] of SIZES) {
    for (const quality of QUALITIES) {
      for (const look of LOOKS) {
        const cardBefore = nvidiaMemory();
        const { context, page, problems } = await newPage(machine, width, height, display(quality));
        await play(page, `${machine.url}?pixel=${look}`);
        const renderer = await page.evaluate(() => window.__perf.renderer());
        assertRealGpu(renderer);
        const seconds = ROUTE_MINUTES ? ROUTE_MINUTES * 60 : length / ROUTE_SPEED;
        const before = load1();
        const startMemory = await memory(machine, page, cardBefore);
        const others = watchForeignGpu();
        await page.evaluate(() => window.__perf.start());
        const started = await page.evaluate(() => performance.now());
        // The player is moved along the route by the clock, one place per animation frame, so every
        // run passes the same spots at the same moments.
        const travelled = await page.evaluate(({ source, route, speed, seconds, length }) => new Promise<{ moves: number; refused: number; chunksNear: number }>((done) => {
          const at = new Function(`return (${source})`)() as typeof along;
          let began: number | null = null;
          let moves = 0;
          let refused = 0;
          let chunksNear = 0;
          const step = (now: number): void => {
            began ??= now;
            const elapsed = (now - began) / 1000;
            const spot = at(route, (elapsed * speed) % length);
            moves++;
            if (!window.__sim!.place(spot.x, spot.z, spot.yaw)) refused++;
            if (moves % 60 === 0) chunksNear = Math.max(chunksNear, window.__sim!.snapshot().chunks.near);
            if (elapsed < seconds) requestAnimationFrame(step);
            else done({ moves, refused, chunksNear });
          };
          requestAnimationFrame(step);
        }), { source: along.toString(), route, speed: ROUTE_SPEED, seconds, length });
        const frames = await page.evaluate(() => window.__perf.stop());
        const otherGpu = others();
        const longTasks = await page.evaluate((since) => window.__perf.longTasks.filter((t) => t.at >= since).map((t) => Math.round(t.ms)), started);
        const endMemory = await memory(machine, page, cardBefore);
        runs.push({
          size: `${width}x${height}`, quality, look, renderer, load: { before, after: load1() }, otherGpu,
          routeMetres: Math.round(length), seconds: Math.round(seconds), speed: ROUTE_SPEED, ...travelled,
          ...summarize(frames),
          over16_7: frames.intervals.filter((v) => v > 16.7).length,
          over20: frames.intervals.filter((v) => v > 20).length,
          longTasks, startMemory, endMemory, problems,
        });
        console.error(`route ${width}x${height} ${quality} look ${look}: done, load ${load1()}`);
        await context.close();
      }
    }
  }
  return runs;
}

const ms = (s: ReturnType<typeof summary>): string => (s ? `${s.median} / ${s.p95} / ${s.p99}` : "n/a");

const machine = await open();
const report: Record<string, unknown> = {
  gpu: GPU, headless: HEADLESS, browser: machine.browser.version(), powerProfile: powerProfile(),
  loadAtStart: load1(), date: new Date().toISOString(),
};
try {
  if (parts.includes("load")) report.load = await loadPart(machine);
  if (parts.includes("views")) report.views = await viewsPart(machine);
  if (parts.includes("route")) report.route = await routePart(machine);
} finally {
  report.loadAtEnd = load1();
  await machine.close();
}

mkdirSync("artifacts/perf", { recursive: true });
const file = `artifacts/perf/${GPU}${process.env.TAG ? `-${process.env.TAG}` : ""}.json`;

const loaded = report.load as Awaited<ReturnType<typeof loadPart>> | undefined;
if (loaded) {
  console.log("\n## Load\n");
  console.log(JSON.stringify(loaded.transfer));
  for (const run of loaded.runs) {
    console.log(`load ${run.load}: title ${run.titlePaintMs?.toFixed(0)} ms, play-ready ${run.playReadyMs} ms, long tasks over 100 ms after title: ${run.longTasksAfterTitle.join(" ") || "none"}; after Play enabled: ${JSON.stringify(run.longTasksAfterPlayReady)}; problems ${run.problems.length}`);
  }
}
const views = report.views as Awaited<ReturnType<typeof viewsPart>> | undefined;
if (views) {
  console.log(`\n## Views (${views.renderer})\n`);
  console.log("Times in ms, median / p95 / p99.\n");
  // Pooled over the views and rounds of one setting, then the slowest view alone.
  console.log("| Size | Quality | Look | Frame interval | GPU | Main thread | Max draws | Max triangles | Slowest view by GPU p95 | Others on Intel GPU, max % | Load |");
  console.log("|---|---|---|---|---|---|---:|---:|---|---:|---|");
  const groups = new Map<string, typeof views.rows>();
  for (const row of views.rows) {
    const key = `${row.size} | ${row.quality} | ${row.look}${CULLS.length > 1 ? ` | cull ${row.cull}` : ""}${CELLS.length > 1 ? ` | cell ${row.cell}` : ""}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  for (const [key, rows] of groups) {
    const pooled = (name: "intervals" | "cpu" | "gpu") => summary(rows.flatMap((row) => row.raw[name]));
    const slowest = rows.reduce((a, b) => ((b.gpuMs?.p95 ?? b.frameMs!.p95) > (a.gpuMs?.p95 ?? a.frameMs!.p95) ? b : a));
    const loads = rows.map((row) => row.load);
    console.log(`| ${key} | ${ms(pooled("intervals"))} | ${ms(pooled("gpu"))} | ${ms(pooled("cpu"))} | ${Math.max(...rows.map((r) => r.drawCalls))} | ${Math.max(...rows.map((r) => r.triangles))} | ${slowest.view} (${slowest.gpuMs?.p95 ?? "n/a"}, frame p95 ${slowest.frameMs!.p95}) | ${Math.max(...rows.map((r) => r.otherGpu))} | ${Math.min(...loads)}-${Math.max(...loads)} |`);
  }
  console.log("\n| View | Size | Quality | Look | Cull | Cell | Canvas | Frame p95 | GPU median / p95 | Draws | Triangles | Cells shown | Intel MHz | Others on Intel GPU, % | Load |");
  console.log("|---|---|---|---|---|---|---|---:|---|---:|---:|---|---:|---:|---:|");
  for (const r of views.rows) {
    console.log(`| ${r.view} | ${r.size} | ${r.quality} | ${r.look} | ${r.cull} | ${r.cell === "0" ? 384 : r.cell} | ${r.canvas} | ${r.frameMs!.p95} | ${r.gpuMs?.median ?? "n/a"} / ${r.gpuMs?.p95 ?? "n/a"} | ${r.drawCalls} | ${r.triangles} | ${r.chunks.near}/${r.chunks.total} | ${r.intelMhz} | ${r.otherGpu} | ${r.load} |`);
  }
}
const routes = report.route as Awaited<ReturnType<typeof routePart>> | undefined;
if (routes) {
  console.log("\n## Route\n");
  console.log("| Size | Quality | Look | Seconds | Frame ms | Over 16.7 / 20 ms | GPU ms | Main thread ms | Max draws | Max triangles | Long tasks > 100 ms | JS heap | Tab PSS | GPU process PSS | Textures + render buffers | Vertex buffers | NVIDIA delta | Refused moves | Others on Intel GPU, % | Load |");
  console.log("|---|---|---|---:|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---|");
  for (const r of routes) {
    const m = r.endMemory;
    console.log(`| ${r.size} | ${r.quality} | ${r.look} | ${r.seconds} | ${ms(r.frameMs)} | ${r.over16_7} / ${r.over20} of ${r.frameMs!.samples} | ${ms(r.gpuMs)} | ${ms(r.cpuMs)} | ${r.drawCalls} | ${r.triangles} | ${r.longTasks.filter((t) => t > 100).length} | ${m.jsHeapMiB} | ${m.tabMiB} | ${m.gpuProcessMiB} | ${mib((m.textureMiB + m.renderbufferMiB) * 1048576)} | ${m.vertexBufferMiB} | ${m.nvidiaDeltaMiB ?? "n/a"} | ${r.refused}/${r.moves} | ${r.otherGpu} | ${r.load.before}-${r.load.after} |`);
    if (r.problems.length) console.log(r.problems.join("\n"));
  }
}
// The raw samples are large; the file keeps the summaries.
for (const row of views?.rows ?? []) delete (row as { raw?: unknown }).raw;
writeFileSync(file, JSON.stringify(report, null, 2));
console.error(`wrote ${file}`);
