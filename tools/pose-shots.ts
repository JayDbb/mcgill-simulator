/**
 * Screenshots from named review poses or from a free camera, for before/after comparison of a mesh change
 * (dev server, no HUD or names). Usage:
 *   node tools/pose-shots.ts <outDir> <pose> [<pose> ...]
 * where <pose> is a name from src/render/poses.ts (for example `bm`) or "eyeX,eyeZ,eyeHeight:targetX,targetZ,targetHeight"
 * in local metres (docs/coordinates.md). A free camera is pushed out of solids, so pick open ground.
 * Environment: SHOTS_PORT (default 4655), LOOK=time,weather,season (default day,clear,summer; the game's own default is dusk and snow).
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import type { Pose } from "../src/render/poses.ts";

const [out, ...names] = process.argv.slice(2);
if (!out || names.length === 0) {
  console.error("usage: node tools/pose-shots.ts <outDir> <pose|ex,ez,eh:tx,tz,th> ...");
  process.exit(1);
}
const FREE = /^(-?[\d.]+),(-?[\d.]+),(-?[\d.]+):(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)$/;

/** A free-camera spec as a pose, or null when `name` is a pose name. */
function freePose(name: string): Pose | null {
  const m = FREE.exec(name);
  if (!m) return null;
  const [ex, ez, eh, tx, tz, th] = m.slice(1).map(Number) as [number, number, number, number, number, number];
  return { eye: { x: ex, z: ez, height: eh }, target: { x: tx, z: tz, height: th } };
}

const port = Number(process.env.SHOTS_PORT ?? 4655);
const [time, weather, season] = (process.env.LOOK ?? "day,clear,summer").split(",");
const server = await createServer({ server: { port, strictPort: false }, logLevel: "warn" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
try {
  mkdirSync(out, { recursive: true });
  for (const name of names) {
    const free = freePose(name);
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.addInitScript((prefs) => localStorage.setItem("mcgill.hud.v1", JSON.stringify(prefs)), { v: 2, time, weather, season });
    await page.goto(`${url}?pose=${free ? "vista" : name}`);
    await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
    if (free) await page.evaluate((next) => window.__sim!.lookFrom(next), free);
    await page.waitForTimeout(2500);
    await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
    const file = `${out}/${name.replace(/[^\w-]/g, "_")}.png`;
    await page.screenshot({ path: file });
    await page.close();
    console.log(`saved ${file}`);
  }
} finally {
  await browser.close();
  await server.close();
}
