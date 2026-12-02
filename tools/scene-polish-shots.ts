/**
 * Scene polish shots: Lower Field vista toward the Arts Building, the winter rink and street tree rows.
 * Usage: SHOTS_PORT=4700 node tools/tree-shots.ts [outDir] [filter]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { MCCALL_AXIS, MCCALL_CORNER } from "../src/render/landmarks/mccall.ts";
import type { Pose } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/scene-polish";
const filter = process.argv[3] ?? "";
const port = Number(process.env.SHOTS_PORT ?? 4700);
const P = (ex: number, ez: number, eh: number, tx: number, tz: number, th: number): Pose =>
  ({ eye: { x: ex, z: ez, height: eh }, target: { x: tx, z: tz, height: th } });
const len = Math.hypot(...MCCALL_AXIS);
const [ax, az] = [MCCALL_AXIS[0] / len, MCCALL_AXIS[1] / len];
const mc = (s: number, d: number, height: number): Pose["eye"] =>
  ({ x: MCCALL_CORNER[0] + s * ax - d * az, z: MCCALL_CORNER[1] + s * az + d * ax, height });
const VIEWS: Record<string, { pose: Pose; seasons: string[] }> = {
  vista: { pose: P(-84, -58, 1.8, -163, -165, 16), seasons: ["summer", "autumn", "winter"] },
  vistaHigh: { pose: P(-62, -30, 6, -150, -150, 8), seasons: ["summer", "autumn", "winter"] },
  rink: { pose: P(-56, -30, 2.4, -84, -42, 0.5), seasons: ["winter"] },
  rinkNear: { pose: P(-66, -22, 2.0, -84, -42, 0.3), seasons: ["winter"] },
  row: { pose: { eye: mc(-12, 22, 1.8), target: mc(2, 6, 7) }, seasons: ["summer", "autumn"] },
  rowB: { pose: P(20, -60, 2, 40, -105, 20), seasons: ["summer"] },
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
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title, #boot { display: none !important; }" });
  for (const season of ["summer", "autumn", "winter"]) {
    await page.evaluate((v) => {
      for (const [id, value] of [["season", v], ["time", "day"], ["weather", "clear"]] as const) {
        const el = document.querySelector<HTMLSelectElement>(`#hud-${id}`)!;
        el.value = value;
        el.dispatchEvent(new Event("change"));
      }
    }, season);
    for (const [name, { pose, seasons }] of Object.entries(VIEWS)) {
      if ((filter && !name.includes(filter)) || !seasons.includes(season)) continue;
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
