/**
 * Street-level tree review shots (Arts forecourt, McCall MacBain corner, Burnside, Redpath Hall approach)
 * in summer, autumn and winter from the dev server.
 * Usage: SHOTS_PORT=4700 node tools/tree-shots.ts [outDir] [filter]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { MCCALL_AXIS, MCCALL_CORNER } from "../src/render/landmarks/mccall.ts";
import type { Pose } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/trees";
const filter = process.argv[3] ?? "";
const port = Number(process.env.SHOTS_PORT ?? 4700);
const P = (ex: number, ez: number, eh: number, tx: number, tz: number, th: number): Pose =>
  ({ eye: { x: ex, z: ez, height: eh }, target: { x: tx, z: tz, height: th } });
const len = Math.hypot(...MCCALL_AXIS);
const [ax, az] = [MCCALL_AXIS[0] / len, MCCALL_AXIS[1] / len];
const mc = (s: number, d: number, height: number): Pose["eye"] =>
  ({ x: MCCALL_CORNER[0] + s * ax - d * az, z: MCCALL_CORNER[1] + s * az + d * ax, height });
const VIEWS: Record<string, Pose> = {
  arts: P(-136, -146, 1.7, -163, -165, 12),
  arts3m: P(-123, -135, 3, -163, -164.5, 11),
  mccall: { eye: mc(-13, -11, 1.8), target: mc(4, 6, 8) },
  mccallAve: { eye: mc(-12, 22, 1.8), target: mc(2, 6, 7) },
  burnside: P(20, -60, 2, 40, -105, 20),
  burnsideLawn: P(-20, -20, 2.5, -20, -100, 22),
  hall: P(-108, -43, 2.6, -135, -10, 13),
  hallStreet: P(-170, 24, 1.8, -150, 4, 14),
};
const server = await createServer({ server: { port, strictPort: false }, logLevel: "warn" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
try {
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto(`${url}?pose=a`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
  for (const season of ["summer", "autumn", "winter"]) {
    await page.evaluate((v) => {
      for (const [id, value] of [["season", v], ["time", "day"], ["weather", "clear"]] as const) {
        const el = document.querySelector<HTMLSelectElement>(`#hud-${id}`)!;
        el.value = value;
        el.dispatchEvent(new Event("change"));
      }
    }, season);
    for (const [name, pose] of Object.entries(VIEWS)) {
      if (filter && !name.includes(filter)) continue;
      await page.evaluate((p) => window.__sim!.lookFrom(p), pose);
      await page.waitForTimeout(3000);
      await page.screenshot({ path: `${out}/${name}-${season}.png` });
      console.log(`saved ${out}/${name}-${season}.png`);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
