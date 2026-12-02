/**
 * Review screenshots of Redpath Museum, Redpath Hall and Morrice Hall from fixed poses.
 * Usage: node tools/redpath-shots.ts [outDir] [only] (dev server, or production with BUILD=1)
 * The camera is moved with `window.__sim.lookFrom` after a first `?pose=` load.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import type { Pose } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/redpath";
const only = process.argv[3];
const port = Number(process.env.SHOTS_PORT ?? 4617);
const extra = process.env.SHOTS_QUERY ? `&${process.env.SHOTS_QUERY}` : "";
const p = (x: number, z: number, height: number) => ({ x, z, height });

const SHOTS: Record<string, Pose> = {
  "museum-front": { eye: p(-122, -52, 2.4), target: p(-147, -78, 10) },
  "museum-far": { eye: p(-104, -36, 2.6), target: p(-147, -80, 12) },
  "lowerfield": { eye: p(-88, -48, 1.7), target: p(-152, -6, 18) },
  "lowerfield-up": { eye: p(-88, -48, 1.7), target: p(-152, 2, 34) },
  "library-south": { eye: p(-70, 75, 12), target: p(-115, 30, 16) },
  "museum-34": { eye: p(-108, -92, 5), target: p(-148, -76, 9) },
  "museum-aerial": { eye: p(-90, -40, 38), target: p(-150, -80, 6) },
  "hall-front": { eye: p(-108, -43, 2.6), target: p(-135, -10, 13) },
  "hall-34": { eye: p(-112, -12, 6), target: p(-148, 0, 14) },
  "hall-sw": { eye: p(-170, 30, 5), target: p(-150, 2, 16) },
  "hall-aerial": { eye: p(-80, -30, 40), target: p(-140, 0, 6) },
  // McTavish Street (OSM way/263901278) runs along the hall's south-west end: the owner's photo looks from it.
  "hall-street": { eye: p(-170, 24, 1.8), target: p(-150, 4, 14) },
  "hall-street-far": { eye: p(-176, 30, 2), target: p(-150, 4, 13) },
  "hall-street-s": { eye: p(-141, 38, 2), target: p(-152, 4, 13) },
  "hall-street-s2": { eye: p(-152, 42, 2.2), target: p(-152, 4, 14) },
  "hall-west": { eye: p(-140, -40, 5), target: p(-145, -5, 10) },
  "morrice-front": { eye: p(-138, -18, 5), target: p(-165, -30, 11) },
  "morrice-34": { eye: p(-130, -50, 6), target: p(-163, -28, 12) },
  "morrice-aerial": { eye: p(-120, -60, 40), target: p(-165, -26, 6) },
  "quad-side": { eye: p(-150, 62, 3), target: p(-118, 27, 14) },
  "quad-side-34": { eye: p(-160, 45, 14), target: p(-115, 20, 14) },
  "quad-far": { eye: p(-135, 85, 25), target: p(-100, 20, 10) },
  "top-down": { eye: p(-140, 0.01, 150), target: p(-140, 0, 0) },
  "all-aerial": { eye: p(-60, -60, 55), target: p(-145, -35, 6) },
};

const server = process.env.BUILD
  ? await preview({ preview: { port, strictPort: false }, logLevel: "warn" })
  : await createServer({ server: { port, strictPort: false }, logLevel: "warn" });
if (!process.env.BUILD) await (server as Awaited<ReturnType<typeof createServer>>).listen();
const url = process.env.BUILD
  ? (server as Awaited<ReturnType<typeof preview>>).resolvedUrls!.local[0]!
  : (server as Awaited<ReturnType<typeof createServer>>).resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
try {
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const [time, weather, season] = (process.env.LOOK ?? "day,clear,summer").split(",");
  await page.addInitScript((prefs) => localStorage.setItem("mcgill.hud.v1", JSON.stringify(prefs)), { time, weather, season });
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto(`${url}?pose=vista${extra}`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
  for (const [name, pose] of Object.entries(SHOTS)) {
    if (only && !name.includes(only)) continue;
    await page.evaluate((next) => window.__sim!.lookFrom(next), pose);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
