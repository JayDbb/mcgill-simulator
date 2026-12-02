/**
 * Season review shots: the same poses in winter, autumn and summer around McCall MacBain House,
 * Redpath Museum, Currie, the Arts forecourt bed and the Lower Field hedge (dev server).
 * Usage: SHOTS_PORT=4700 node tools/seasonal-shots.ts [outDir] [seasons, comma list] [nameFilter]
 * Env: LOOK_TIME (default day), LOOK_WEATHER (default clear).
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { MCCALL_AXIS, MCCALL_CORNER } from "../src/render/landmarks/mccall.ts";
import type { Pose } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/seasonal";
const seasons = (process.argv[3] ?? "winter,autumn,summer").split(",");
const filter = process.argv[4] ?? "";
const port = Number(process.env.SHOTS_PORT ?? 4700);
const time = process.env.LOOK_TIME ?? "day";
const weather = process.env.LOOK_WEATHER ?? "clear";
const P = (ex: number, ez: number, eh: number, tx: number, tz: number, th: number): Pose =>
  ({ eye: { x: ex, z: ez, height: eh }, target: { x: tx, z: tz, height: th } });
const len = Math.hypot(...MCCALL_AXIS);
const [ax, az] = [MCCALL_AXIS[0] / len, MCCALL_AXIS[1] / len];
const world = (s: number, d: number, height: number): Pose["eye"] =>
  ({ x: MCCALL_CORNER[0] + s * ax - d * az, z: MCCALL_CORNER[1] + s * az + d * ax, height });
const M = (eye: [number, number, number], target: [number, number, number]): Pose => ({ eye: world(...eye), target: world(...target) });

const VIEWS: Record<string, Pose> = {
  "mccall-door": M([5, -9, 1.7], [6, 0, 4.5]),
  "mccall-corner": M([-13, -11, 1.8], [4, 6, 8]),
  "mccall-avenue": M([-12, 22, 1.8], [2, 6, 7]),
  "mccall-threeq": M([-18, -16, 6], [6, 6, 9]),
  "redpath-front": P(-122, -52, 2.4, -147, -78, 10),
  "redpath-34": P(-108, -92, 5, -148, -76, 9),
  "currie-street": P(-290, -652, 2.5, -312, -652, 9),
  "currie-34": P(-275, -625, 8, -312, -655, 8),
  "arts-bed": P(-128, -134, 2.2, -150, -155, 1.5),
  "arts-bed2": P(-142.7, -135.3, 1.7, -149, -158, 4),
  "arts-front": P(-123, -135, 3, -163, -164.5, 11),
  "lower-field": P(-88, -48, 1.7, -152, -6, 18),
  "lower-field2": P(-40, -20, 14, -100, -60, 4),
  "hedge-b": P(-2, -72, 2, -18, -54, 0.5),
  "hedge-a": P(24, 80, 2, -3.5, 76.5, 0.5),
  "hedge-up": P(22, 82, 9, -3.5, 76.5, 0),
  "bed-up": P(-138, -145, 7, -146.8, -152.8, 0),
};

const server = await createServer({ server: { port, strictPort: false }, logLevel: "warn" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
try {
  mkdirSync(out, { recursive: true });
  for (const season of seasons) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("pageerror", (e) => console.error(e.message));
    await page.goto(`${url}?pose=vista`);
    await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
    for (const [id, value] of [["season", season], ["time", time], ["weather", weather]] as const) {
      await page.evaluate(([i, v]) => {
        const el = document.querySelector<HTMLSelectElement>(`#hud-${i}`)!;
        el.value = v!;
        el.dispatchEvent(new Event("change"));
      }, [id, value]);
    }
    await page.addStyleTag({ content: "#hud, #credits, #fps, #title, #boot { display: none !important; }" });
    for (const [name, pose] of Object.entries(VIEWS)) {
      if (filter && !name.includes(filter)) continue;
      await page.evaluate((p) => window.__sim!.lookFrom(p), pose);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${out}/${name}-${season}.png` });
      console.log(`saved ${out}/${name}-${season}.png`);
    }
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
