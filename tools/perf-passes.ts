/**
 * PERF-501.3 / ART-102.5: GPU time by pass and program, from one timer query per draw call
 * (tools/perf/passes.ts). Usage: `node tools/perf-passes.ts` after a build.
 * Environment: GPU=nvidia, QUALITIES, SIZES (WxH), VIEWS (spawn,lawn,libraries), FRAMES, ROUNDS, TAG,
 * VARIANTS (query strings separated by `;`, e.g. `;&lines=270`: measured in turn, ROUNDS times, interleaved),
 * SKIP (substring of a key: its draws are skipped, for ablation).
 * One query per draw adds overhead and the frame timer is not used (it would nest), so read the shares and
 * the ratios between variants, not the sum. Headless, real GPU only.
 * Writes artifacts/perf/passes-<gpu>[-tag].json and prints one Markdown table of medians over the rounds.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { assertRealGpu, GPU, load1, newPage, open, play, watchForeignGpu } from "./perf/browser.ts";
import { installPassProbe, type PassRow } from "./perf/passes.ts";
import { summary } from "./perf/stats.ts";

const list = (name: string, fallback: string): string[] => (process.env[name] ?? fallback).split(",").filter(Boolean);
const QUALITIES = list("QUALITIES", "high,medium,low");
const SIZES = list("SIZES", "1920x1080").map((s) => s.split("x").map(Number) as [number, number]);
const FRAMES = Number(process.env.FRAMES ?? 120);
const SPOTS: Record<string, { x: number; z: number; yaw: number }> = {
  spawn: { x: 36.4, z: -17.5, yaw: 5.32 },
  lawn: { x: -104, z: -50, yaw: 5.6 },
  libraries: { x: -74.4, z: 68.8, yaw: 5.5 },
};
const VIEWS = list("VIEWS", "spawn,lawn,libraries");
const VARIANTS = (process.env.VARIANTS ?? "").split(";");
const ROUNDS = Number(process.env.ROUNDS ?? 1);
/** The groups of the table: the first matching pattern wins. */
const GROUPS: [string, RegExp][] = [
  ["shadow pass", /MeshDepthMaterial/],
  ["facades", /uWindowLight/],
  ["ground (wet, sheen)", /uWet/],
  ["terrain, roofs, other Lambert", /MeshLambertMaterial/],
  ["upscale to canvas", /^canvas/],
];
const OTHER = "other (sky, props, snow, points)";
const group = (key: string): string => GROUPS.find(([, pattern]) => pattern.test(key))?.[0] ?? OTHER;

interface Sample { size: string; quality: string; variant: string; view: string; load: number; otherGpu: number; canvas: string; total: number; groups: Map<string, number>; draws: number; triangles: number; rows: PassRow[] }
const samples: Sample[] = [];

const machine = await open();
try {
  for (let round = 0; round < ROUNDS; round++) {
    for (const [width, height] of SIZES) {
      for (const quality of QUALITIES) {
        for (const variant of round % 2 ? [...VARIANTS].reverse() : VARIANTS) {
          const { context, page } = await newPage(machine, width, height, { quality, frameCap: 0, reducedMotion: false, showFps: false, highContrast: false, lifeDensity: "auto" });
          await page.addInitScript(installPassProbe);
          await play(page, `${machine.url}?pixel=on${variant}`);
          assertRealGpu(await page.evaluate(() => window.__perf.renderer()));
          if (process.env.SKIP) await page.evaluate((s) => window.__passes.skip(s), process.env.SKIP);
          for (const view of VIEWS) {
            await page.evaluate(({ x, z, yaw }) => window.__sim!.place(x, z, yaw), SPOTS[view]!);
            for (const [id, value] of [["time", "dusk"], ["weather", "snow"], ["season", "winter"]] as const) await page.locator(`#hud-${id}`).selectOption(value);
            await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
            await page.waitForTimeout(900);
            const before = load1();
            const others = watchForeignGpu();
            await page.evaluate(() => window.__passes.start());
            await page.waitForFunction((n) => window.__passes.count() >= n, FRAMES, { timeout: 180_000, polling: 100 });
            const { rows } = await page.evaluate(() => window.__passes.stop());
            const groups = new Map<string, number>();
            for (const r of rows) groups.set(group(r.key), (groups.get(group(r.key)) ?? 0) + r.ms);
            samples.push({
              size: `${width}x${height}`, quality, variant, view, load: before, otherGpu: others(),
              canvas: await page.locator("#view").evaluate((c: HTMLCanvasElement) => `${c.width}x${c.height}`),
              total: rows.reduce((a, b) => a + b.ms, 0), groups,
              draws: rows.reduce((a, b) => a + b.draws, 0), triangles: rows.reduce((a, b) => a + b.triangles, 0), rows,
            });
          }
          await context.close();
          console.error(`round ${round} ${width}x${height} ${quality} "${variant}" done, load ${load1()}`);
        }
      }
    }
  }
} finally {
  await machine.close();
}

const names = [...GROUPS.map(([n]) => n), OTHER];
const id = (s: Sample): string => `${s.size}|${s.quality}|${s.variant}|${s.view}`;
console.log(`\nGPU ms per frame by group, median over ${ROUNDS} round(s) of the sum of one query per draw (overhead included).\n`);
console.log(`| Size | Quality | Variant | View | Canvas | ${names.join(" | ")} | Sum | Draws | Triangles | Load | Others on Intel GPU, % |`);
console.log(`|---|---|---|---|---|${names.map(() => "---:").join("|")}|---:|---:|---:|---|---:|`);
for (const key of [...new Set(samples.map(id))]) {
  const some = samples.filter((s) => id(s) === key);
  const first = some[0]!;
  const med = (values: number[]): string => `${(summary(values)?.median ?? 0).toFixed(1)} (min ${Math.min(...values).toFixed(1)})`;
  const loads = some.map((s) => s.load);
  console.log(`| ${first.size} | ${first.quality} | ${first.variant || "default"} | ${first.view} | ${first.canvas} | ${names.map((n) => med(some.map((s) => s.groups.get(n) ?? 0))).join(" | ")} | ${med(some.map((s) => s.total))} | ${first.draws} | ${first.triangles} | ${Math.min(...loads)}-${Math.max(...loads)} | ${Math.max(...some.map((s) => s.otherGpu))} |`);
}
mkdirSync("artifacts/perf", { recursive: true });
writeFileSync(`artifacts/perf/passes-${GPU}${process.env.TAG ? `-${process.env.TAG}` : ""}.json`, JSON.stringify(samples.map((s) => ({ ...s, groups: Object.fromEntries(s.groups) })), null, 2));
