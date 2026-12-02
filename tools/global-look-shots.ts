/**
 * Before/after screenshots for the global look fixes (window glow, slate snow, ground patches):
 * review poses under chosen time, weather and season, on the dev server.
 * Usage: node tools/global-look-shots.ts outDir time,weather,season pose,pose,...
 * Example: node tools/global-look-shots.ts artifacts/look-a day,clear,summer l,x,ab
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { REVIEW_POSES } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/global-look";
const [time = "dusk", weather = "snow", season = "winter"] = (process.argv[3] ?? "").split(",");
const names = (process.argv[4] ?? "l,x,ab,o,m").split(",");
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
  await page.goto(`${url}?pose=${names[0]}`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
  for (const name of names) {
    const pose = REVIEW_POSES[name as keyof typeof REVIEW_POSES];
    if (!pose) continue;
    await page.evaluate((next) => window.__sim!.lookFrom(next), pose);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}-${time}-${weather}-${season}.png` });
    console.log(`saved ${out}/${name}-${time}-${weather}-${season}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
