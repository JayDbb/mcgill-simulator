/**
 * Review screenshots of one building from compass-style poses around its footprint centre.
 * Usage: SHOTS_PORT=4600 node tools/campus-shots.ts way/141017746 outDir [bearingDeg] [distance] [targetHeight]
 * The bearing is the world direction (degrees, 0 = +x, 90 = +z) from the building to the camera.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { loadRealWorld } from "../tests/helpers.ts";
import type { Pose } from "../src/render/poses.ts";

const [id, out, bearing = "0", dist = "30", targetH = "6"] = process.argv.slice(2);
const world = await loadRealWorld();
const ring = world.buildings.find((b) => b.id === id)!.rings[0]!;
let cx = 0;
let cz = 0;
for (let i = 0; i < ring.length / 2; i++) { cx += ring[i * 2]!; cz += ring[i * 2 + 1]!; }
cx /= ring.length / 2;
cz /= ring.length / 2;
const around = (deg: number, d: number, height: number): Pose["eye"] => {
  const a = (deg * Math.PI) / 180;
  return { x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, height };
};
const at = { x: cx, z: cz, height: Number(targetH) };
const b = Number(bearing);
const D = Number(dist);
const VIEWS: Record<string, Pose> = {
  street: { eye: around(b, D, 1.7), target: at },
  threeq: { eye: around(b + 40, D * 1.1, 8), target: at },
  threeqb: { eye: around(b - 40, D * 1.1, 8), target: at },
  aerial: { eye: around(b + 25, D * 1.5, 45), target: { ...at, height: 4 } },
  back: { eye: around(b + 180, D, 3), target: at },
};
const port = Number(process.env.SHOTS_PORT ?? 4600);
const server = await createServer({ server: { port, strictPort: false }, logLevel: "warn" }).then((s) => s.listen());
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
try {
  mkdirSync(out!, { recursive: true });
  const only = process.env.ONLY?.split(",");
  for (const [name, view] of Object.entries(VIEWS)) {
    if (only && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const [time, weather, season] = (process.env.LOOK ?? "day,clear,summer").split(",");
    await page.addInitScript((prefs) => localStorage.setItem("mcgill.hud.v1", JSON.stringify(prefs)), { time, weather, season });
    page.on("pageerror", (e) => console.error(`${name}: ${e.message}`));
    await page.goto(`${url}?pose=vista${process.env.EXTRA ?? ""}`);
    await page.locator("body[data-pose-ready]").waitFor({ timeout: 120_000 });
    await page.evaluate((p) => window.__sim!.lookFrom(p), view);
    await page.waitForTimeout(2500);
    await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
    await page.screenshot({ path: `${out}/${name}.png` });
    await page.close();
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
