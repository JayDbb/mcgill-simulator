/** Aerials of flat-roof landmarks on the dev server. Usage: node tools/roof-shots.ts outDir time,weather,season [place,...] */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import type { Pose } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/roofs";
const [time = "day", weather = "clear", season = "summer"] = (process.argv[3] ?? "").split(",");
const PLACES: Record<string, [number, number, number]> = {
  cours: [141.5, 313, 95], pavillons: [-511.3, -530.6, 85], admin: [-460.9, -486.2, 70], neuro: [-449.9, -615.7, 85],
  trottier: [-277.4, -397.7, 60], wong: [-248.6, -314.4, 60], genome: [-317.1, -359.1, 60], ferrier: [-189.2, -223.5, 60],
  stewart: [-463.9, 126.2, 70], leacock: [-197.9, -81.6, 60], duff: [-388.8, -559.5, 60], arts: [-165.5, -165, 70],
  morrice: [-164.5, -28.4, 50], redpath: [-330, -60, 60],
};
const only = process.argv[4]?.split(",");
const pose = ([x, z, d]: [number, number, number]): Pose =>
  ({ eye: { x: x + d * 0.5, z: z + d * 0.6, height: d * 0.85 }, target: { x, z, height: 5 } });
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
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}-${season}-${time}.png` });
    console.log(`saved ${out}/${name}-${season}-${time}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
