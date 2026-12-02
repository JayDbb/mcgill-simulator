/**
 * Review screenshots for the Macdonald, Strathcona Music and Strathcona Anatomy landmarks, from poses
 * written in the landmark frame (s, d, height above ground), with the dev server so that no build is needed.
 * Usage: SHOTS_PORT=4511 node tools/macdonald-shots.ts [outDir] [poseName ...]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import type { Pose } from "../src/render/poses.ts";

const AX = [0.8192, 0.5736] as const;
const w = (s: number, d: number, height: number): Pose["eye"] => ({
  x: s * AX[0] - d * AX[1], z: s * AX[1] + d * AX[0], height,
});
const wm = (s: number, d: number, height: number): Pose["eye"] => ({
  x: s * 0.913 - d * 0.408, z: s * 0.408 + d * 0.913, height,
});
/** Poses in the Music Building's own rotated frame. */
const viewM = (eye: [number, number, number], target: [number, number, number]): Pose => ({ eye: wm(...eye), target: wm(...target) });
const view = (eye: [number, number, number], target: [number, number, number]): Pose => ({ eye: w(...eye), target: w(...target) });

const POSES: Record<string, Pose> = {
  "eng-front": view([-170, -40, 2.5], [-170, -87, 12]),
  "eng-3q": view([-142, -72, 3], [-187, -101, 12]),
  "eng-3q-west": view([-215, -62, 3], [-170, -100, 12]),
  "eng-air": view([-120, -20, 50], [-170, -110, 10]),
  "har-front": view([-112, -60, 3], [-114, -108, 14]),
  "har-3q": view([-80, -80, 3], [-120, -118, 14]),
  "har-air": view([-80, -50, 40], [-125, -125, 10]),
  "har-door": view([-110, -85, 2], [-110, -108, 5]),
  "music-front": viewM([35, -222, 2.5], [35, -255, 9]),
  "music-3q": viewM([12, -236, 3], [45, -255, 10]),
  "music-3q-east": viewM([88, -225, 4], [55, -250, 10]),
  "music-air": viewM([40, -200, 45], [40, -262, 8]),
  "ana-n": { eye: { x: -280, z: -370, height: 16 }, target: { x: -335, z: -400, height: 10 } },
  "ana-door": view([-474, -140, 4], [-495, -140, 9]),
  "ana-3q": view([-480, -115, 5], [-515, -140, 10]),
  "ana-air": view([-455, -105, 40], [-520, -150, 8]),
};

const out = process.argv[2] ?? "artifacts/mac";
const names = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(POSES);
const server = await createServer({ server: { port: Number(process.env.SHOTS_PORT ?? 4511), strictPort: false }, logLevel: "warn" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
try {
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const [time, weather, season] = (process.env.LOOK ?? "day,clear,summer").split(",");
  await page.addInitScript((prefs) => localStorage.setItem("mcgill.hud.v1", JSON.stringify(prefs)), { time, weather, season });
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto(`${url}?pose=vista${process.env.EXTRA ?? ""}`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
  for (const name of names) {
    await page.evaluate((pose) => new Promise<void>((done) => {
      window.__sim!.lookFrom(pose);
      requestAnimationFrame(() => requestAnimationFrame(() => done()));
    }), POSES[name]!);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
