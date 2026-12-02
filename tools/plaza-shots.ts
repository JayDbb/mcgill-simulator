/**
 * 3/4 elevated views of the plazas that read as lawn (review 4), on the dev server.
 * Usage: node tools/plaza-shots.ts outDir time,weather,season [place,place]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import type { Pose } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/plaza";
const [time = "day", weather = "clear", season = "summer"] = (process.argv[3] ?? "").split(",");
/** Landmark centres in local metres (from tools/dump-footprints.ts) and the eye distance. */
const PLACES: Record<string, [number, number, number]> = {
  trottier: [-277.4, -397.7, 60], wong: [-248.6, -314.4, 60], mcconnell: [-58.5, -247.1, 70],
  "univ-centre": [-206.2, 19.7, 60], strathcona: [-342.6, -416.2, 80], "cours-mont-royal": [141.5, 313, 120],
  arts: [-165.5, -165, 60], gates: [51.2, -12.8, 50],
};
const only = process.argv[4]?.split(",");
const pose = ([x, z, d]: [number, number, number]): Pose =>
  ({ eye: { x: x + d * 0.7, z: z + d * 0.7, height: d * 0.7 }, target: { x, z, height: 5 } });
const port = Number(process.env.SHOTS_PORT ?? 4711);
const server = await createServer({ server: { port, strictPort: false }, logLevel: "warn" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
try {
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (error) => console.error(error.message));
  await page.addInitScript((prefs) => localStorage.setItem("mcgill.hud.v1", JSON.stringify(prefs)), { time, weather, season });
  await page.goto(`${url}?pose=vista`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
  for (const [name, place] of Object.entries(PLACES)) {
    if (only && !only.includes(name)) continue;
    await page.evaluate((next) => window.__sim!.lookFrom(next), pose(place));
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${out}/${name}-${season}.png` });
    console.log(`saved ${out}/${name}-${season}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
