/**
 * PERF-504: frame times, GPU time, draw calls and triangles in free flight (FEAT-223) at fixed altitudes over
 * the spawn and downtown. Usage: `node tools/perf-flight.ts` after a build. Environment: GPU=nvidia, SIZE (1280x720),
 * QUALITY (high), ALTS (100,250), SPOTS (spawn,downtown), PITCHES (down,horizon), ROUNDS (3), FRAMES (240), TAG.
 * The altitude is set again every 100 ms (`__flight.setAltitude`, a test aid), so the craft flies on at cruise speed
 * and drifts over the ground; the drift in metres is recorded. Headless, real GPU only.
 * Writes artifacts/perf/flight-<gpu>[-tag].json and prints a Markdown table.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { toLocal } from "../src/core/coords.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { assertRealGpu, GPU, intelClockMhz, load1, newPage, open, play, watchForeignGpu } from "./perf/browser.ts";
import { summary, type Summary } from "./perf/stats.ts";

const list = (name: string, fallback: string): string[] => (process.env[name] ?? fallback).split(",").filter(Boolean);
const [WIDTH, HEIGHT] = (process.env.SIZE ?? "1280x720").split("x").map(Number) as [number, number];
const ALTS = list("ALTS", "100,250").map(Number);
const ROUNDS = Number(process.env.ROUNDS ?? 3);
const FRAMES = Number(process.env.FRAMES ?? 240);
const PITCH = { down: 0.25, horizon: -0.2 } as const;
const SPOTS: Record<string, { x: number; z: number }> = { spawn: { x: PLAY_SPAWN.x, z: PLAY_SPAWN.z }, downtown: toLocal({ lat: 45.505, lon: -73.5772 }) };
const NAMES = list("SPOTS", "spawn,downtown");
const PITCHES = list("PITCHES", "down,horizon") as (keyof typeof PITCH)[];

interface Row {
  round: number; spot: string; altitude: number; view: string; load: number; otherGpu: number; intelMhz: number | null; driftM: number;
  frameMs: Summary | null; gpuMs: Summary | null; cpuMs: Summary | null; draws: number; triangles: number;
}

const machine = await open();
const rows: Row[] = [];
let renderer = "";
try {
  for (let round = 0; round < ROUNDS; round++) {
    for (const name of NAMES) {
      const spot = SPOTS[name]!;
      const { context, page, problems } = await newPage(machine, WIDTH, HEIGHT, {
        quality: process.env.QUALITY ?? "high", frameCap: 0, reducedMotion: false, showFps: false, highContrast: false, lifeDensity: "auto",
      });
      await play(page, machine.url);
      renderer = await page.evaluate(() => window.__perf.renderer());
      assertRealGpu(renderer);
      if (!(await page.evaluate(({ x, z }) => window.__sim!.place(x, z, 0), spot))) throw new Error(`Cannot stand at ${name}`);
      await page.waitForTimeout(500);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press("Digit5");
      await page.waitForFunction(() => window.__flight!.state() !== null, undefined, { timeout: 30_000 });
      await page.keyboard.down("KeyW");
      await page.keyboard.down("Space");
      await page.waitForFunction(() => (window.__flight!.state()?.altitude ?? 0) > 6, undefined, { timeout: 60_000 });
      await page.keyboard.up("KeyW");
      await page.keyboard.up("Space");
      for (const altitude of round % 2 ? [...ALTS].reverse() : ALTS) {
        for (const view of round % 2 ? [...PITCHES].reverse() : PITCHES) {
          await page.evaluate(([h, p]) => {
            const holder = window as unknown as { __hold?: number };
            const hold = (): void => { window.__flight!.setAltitude(h!); window.__flight!.look(0, p!); };
            hold();
            if (holder.__hold) clearInterval(holder.__hold);
            holder.__hold = window.setInterval(hold, 100);
          }, [altitude, PITCH[view]]);
          await page.waitForTimeout(1200);
          const from = await page.evaluate(() => window.__sim!.snapshot().position);
          const before = load1();
          const clock: number[] = [];
          const sampler = setInterval(() => clock.push(intelClockMhz() ?? 0), 100);
          const others = watchForeignGpu();
          await page.evaluate(() => window.__perf.start());
          await page.waitForFunction((n) => window.__perf.count() >= n, FRAMES, { timeout: 180_000, polling: 100 });
          const frames = await page.evaluate(() => window.__perf.stop());
          const otherGpu = others();
          clearInterval(sampler);
          const to = await page.evaluate(() => window.__sim!.snapshot().position);
          rows.push({
            round, spot: name, altitude, view, load: before, otherGpu, intelMhz: summary(clock)?.median ?? null,
            driftM: Math.round(Math.hypot(to.x - from.x, to.z - from.z)),
            frameMs: summary(frames.intervals), gpuMs: summary(frames.gpu), cpuMs: summary(frames.cpu),
            draws: Math.max(0, ...frames.draws), triangles: Math.max(0, ...frames.triangles),
          });
          console.error(`round ${round} ${name} ${altitude} m ${view}: load ${before}, other ${otherGpu}%`);
        }
      }
      if (problems.length) console.error(problems.join("\n"));
      await context.close();
    }
  }
} finally {
  await machine.close();
}

mkdirSync("artifacts/perf", { recursive: true });
const file = `artifacts/perf/flight-${GPU}${process.env.TAG ? `-${process.env.TAG}` : ""}.json`;
writeFileSync(file, JSON.stringify({ gpu: GPU, renderer, size: `${WIDTH}x${HEIGHT}`, date: new Date().toISOString(), rows }, null, 2));
console.log("| Round | Spot | Altitude | View | Frame median / p95 / p99 | GPU median / p95 | Draws | Triangles | Drift m | Others % | Load |");
console.log("|---|---|---:|---|---|---|---:|---:|---:|---:|---:|");
for (const r of rows) {
  console.log(`| ${r.round} | ${r.spot} | ${r.altitude} | ${r.view} | ${r.frameMs?.median} / ${r.frameMs?.p95} / ${r.frameMs?.p99} | ${r.gpuMs?.median ?? "n/a"} / ${r.gpuMs?.p95 ?? "n/a"} | ${r.draws} | ${r.triangles} | ${r.driftM} | ${r.otherGpu} | ${r.load} |`);
}
console.error(`wrote ${file}`);
