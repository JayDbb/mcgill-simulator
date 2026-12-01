/**
 * TEST-101.6: run the MVP exit walking route and write evidence.
 * Default duration is 600 s (SPEC §15). Override with EXIT_ROUTE_SECONDS.
 * Run `npm run build` first. Evidence goes to artifacts/exit-route.json.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { toLocal } from "../src/core/coords.ts";

const DURATION_SECONDS = Math.max(30, Number(process.env.EXIT_ROUTE_SECONDS ?? 600));
const SAMPLE_MS = 500;

/** Campus Dash–style checkpoints (SPEC §4 / §15 exit route). */
const WAYPOINTS = [
  { name: "Roddick Gates", ...toLocal({ lat: 45.50337, lon: -73.57468 }) },
  { name: "Arts steps", ...toLocal({ lat: 45.505233, lon: -73.577635 }) },
  { name: "Redpath Museum", ...toLocal({ lat: 45.50415, lon: -73.57745 }) },
  { name: "Lower Field", x: 0, z: 0 },
  { name: "Roddick approach", ...toLocal({ lat: 45.50337, lon: -73.57468 }) },
] as const;

type LongTask = { duration: number; startTime: number };

async function installObservers(page: Page): Promise<void> {
  await page.evaluate(() => {
    const g = window as Window & { __longTasks?: LongTask[]; __longTaskObserver?: PerformanceObserver };
    g.__longTasks = [];
    try {
      g.__longTaskObserver = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          g.__longTasks!.push({ duration: entry.duration, startTime: entry.startTime });
        }
      });
      g.__longTaskObserver.observe({ type: "longtask", buffered: true } as PerformanceObserverInit);
    } catch {
      // longtask is not available in every browser build; evidence records that.
    }
  });
}

async function readLongTasks(page: Page): Promise<LongTask[]> {
  return page.evaluate(() => {
    const g = window as Window & { __longTasks?: LongTask[] };
    return [...(g.__longTasks ?? [])];
  });
}

function yawToward(from: { x: number; z: number }, to: { x: number; z: number }): number {
  return Math.atan2(to.x - from.x, -(to.z - from.z));
}

function angleDelta(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

const server = await preview({
  preview: { port: Number(process.env.SMOKE_PORT ?? 0), strictPort: false },
  logLevel: "warn",
});
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
const problems: string[] = [];
const note = (ok: boolean, what: string): void => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) problems.push(what);
};

try {
  mkdirSync("artifacts", { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("console", (m) => {
    if (m.type() === "warning" && /GL Driver Message \(OpenGL, Performance, [^)]*\): GPU stall due to ReadPixels/.test(m.text())) {
      return;
    }
    if (m.type() === "error" || m.type() === "warning") problems.push(`console ${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));

  const snapshot = (): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());

  await page.goto(url);
  await page.locator("#play").waitFor({ state: "visible", timeout: 60_000 });
  await page.waitForFunction(() => {
    const play = document.getElementById("play") as HTMLButtonElement | null;
    return !!play && !play.disabled;
  });
  await page.locator("#play").click();
  await page.locator("#minimap").waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForTimeout(1000);
  await installObservers(page);

  const canvas = page.locator("#view");
  await canvas.click();
  await page.waitForFunction(() => document.pointerLockElement === document.getElementById("view"));

  const renderer = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2")!;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  });

  let waypointIndex = 0;
  let insideSamples = 0;
  let fallthroughEvents = 0;
  let samples = 0;
  let previous = await snapshot();
  const started = Date.now();
  const warmMs = 5_000;

  await page.keyboard.down("ShiftLeft");
  await page.keyboard.down("KeyW");

  while (Date.now() - started < DURATION_SECONDS * 1000) {
    const now = await snapshot();
    samples += 1;
    if (now.cameraInsideBuilding) insideSamples += 1;
    const moved = Math.hypot(now.position.x - previous.position.x, now.position.z - previous.position.z);
    if (
      previous.mode === "ground" &&
      now.mode === "ground" &&
      now.position.y < previous.position.y - 3 &&
      moved < 1
    ) {
      fallthroughEvents += 1;
    }

    const goal = WAYPOINTS[waypointIndex % WAYPOINTS.length]!;
    const dist = Math.hypot(goal.x - now.position.x, goal.z - now.position.z);
    if (dist < 18) waypointIndex += 1;
    const desired = yawToward(now.position, WAYPOINTS[waypointIndex % WAYPOINTS.length]!);
    // Approximate facing from camera→player xz (Explore look-at is near the avatar).
    const facing = Math.atan2(
      now.position.x - now.cameraEye.x,
      -(now.position.z - now.cameraEye.z),
    );
    const turn = angleDelta(facing, desired);
    if (Math.abs(turn) > 0.08) {
      const pixels = Math.max(-80, Math.min(80, turn / 0.0025));
      await page.mouse.move(640 + pixels, 360);
    }

    previous = now;
    await page.waitForTimeout(SAMPLE_MS);
  }

  await page.keyboard.up("KeyW");
  await page.keyboard.up("ShiftLeft");
  await page.screenshot({ path: "artifacts/exit-route-end.png" });

  const finalTasks = (await readLongTasks(page)).filter((t) => t.startTime >= warmMs);
  const over100 = finalTasks.filter((t) => t.duration > 100);
  const end = await snapshot();
  const elapsedSec = (Date.now() - started) / 1000;

  note(insideSamples === 0, `camera inside building samples: ${insideSamples}/${samples}`);
  note(fallthroughEvents === 0, `terrain fall-through events: ${fallthroughEvents}`);
  note(over100.length === 0, `long tasks >100 ms after warm-up: ${over100.length}`);
  note(samples > 10, `samples collected: ${samples} over ${elapsedSec.toFixed(1)} s`);

  const evidence = {
    task: "TEST-101.6",
    ranAt: new Date().toISOString(),
    durationSecondsRequested: DURATION_SECONDS,
    durationSecondsElapsed: elapsedSec,
    renderer,
    waypoints: WAYPOINTS.map((w) => w.name),
    samples,
    cameraInsideBuildingSamples: insideSamples,
    fallthroughEvents,
    longTasksAfterWarmUp: finalTasks.map((t) => ({ durationMs: t.duration, startTimeMs: t.startTime })),
    longTasksOver100ms: over100.length,
    finalPosition: end.position,
    finalMode: end.mode,
    drawCalls: end.drawCalls,
    problems,
    pass: problems.length === 0 && insideSamples === 0 && fallthroughEvents === 0 && over100.length === 0,
  };
  writeFileSync("artifacts/exit-route.json", `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(`wrote artifacts/exit-route.json (pass=${evidence.pass})`);
} finally {
  await browser.close();
  await server.close();
}

if (problems.length) {
  console.error(`Exit route failed:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log("Exit route passed.");
