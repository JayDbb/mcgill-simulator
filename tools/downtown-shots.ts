/**
 * Review screenshots for the downtown towers (2020 University, 2001 University, Place Mercantile)
 * at free camera poses through `window.__sim.lookFrom`, no HUD.
 * Usage: node tools/downtown-shots.ts [outDir] [only-name-prefix]
 * Env: SHOTS_PORT (vite dev server), SHOTS_ENV (season,time,weather; default summer,day,clear).
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import type { Pose } from "../src/render/poses.ts";

type P = [number, number, number];
const pose = (eye: P, target: P): Pose => ({ eye: { x: eye[0], z: eye[1], height: eye[2] }, target: { x: target[0], z: target[1], height: target[2] } });

/** Local metres (x east, z south); heights above the terrain at that point. */
const SHOTS: Record<string, Pose> = {
  "aerial-all": pose([60, 60, 150], [220, -50, 40]),
  "aerial-2020": pose([170, 60, 120], [245, -30, 50]),
  "aerial-2001": pose([200, -170, 130], [290, -90, 45]),
  "aerial-2001b": pose([400, -220, 140], [290, -90, 45]),
  "aerial-mercantile": pose([90, 40, 100], [150, -10, 45]),
  "street-2020": pose([200, 30, 2], [245, -30, 45]),
  "street-2001": pose([320, -150, 2], [290, -90, 40]),
  "street-mercantile": pose([100, 60, 2], [150, -15, 35]),
  "street-mercantile2": pose([60, -40, 2], [150, -15, 35]),
  "field-south": pose([-10, 0, 3], [230, -50, 45]),
  "field-south2": pose([20, -20, 3], [200, -40, 40]),
};

const out = process.argv[2] ?? "artifacts/downtown";
const only = process.argv[3] ?? "";
const port = Number(process.env.SHOTS_PORT ?? 4520);
const server = await createServer({ server: { port, strictPort: false }, logLevel: "warn" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
const problems: string[] = [];
try {
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(`${url}?pose=a`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  const [season = "summer", time = "day", weather = "clear"] = (process.env.SHOTS_ENV || "summer,day,clear").split(",");
  await page.evaluate((choice) => {
    for (const [id, value] of choice) {
      const select = document.getElementById(id) as HTMLSelectElement;
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, [["hud-weather", weather], ["hud-season", season], ["hud-time", time]] as const);
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
  for (const [name, view] of Object.entries(SHOTS)) {
    if (!name.startsWith(only)) continue;
    await page.evaluate((p) => window.__sim!.lookFrom(p), view);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
