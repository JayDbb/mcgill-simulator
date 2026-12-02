/**
 * Review screenshots for McConnell, McIntyre and Burnside at free camera poses through
 * `window.__sim.lookFrom`, no HUD. Usage: node tools/towers-shots.ts [outDir] [only-name-prefix]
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
  "mcconnell-street": pose([-22, -188, 2], [-45, -228, 14]),
  "mcconnell-34": pose([-110, -215, 4], [-70, -245, 15]),
  "mcconnell-air": pose([-10, -160, 30], [-55, -235, 18]),
  "mcintyre-street": pose([-540, 135, 4], [-548, 95, 22]),
  "mcintyre-34": pose([-500, 150, 40], [-550, 80, 25]),
  "mcintyre-air": pose([-535, 185, 55], [-545, 75, 20]),
  "burnside-street": pose([20, -60, 2], [40, -105, 20]),
  "burnside-34": pose([80, -130, 30], [44, -105, 20]),
  "burnside-lawn": pose([110, -30, 2.5], [10, -100, 22]),
  "burnside-lawn2": pose([-20, -20, 2.5], [-20, -100, 22]),
  "mcconnell-plaza": pose([-5, -190, 2.5], [-60, -235, 8]),
  "mcconnell-wide": pose([20, -150, 12], [-55, -235, 15]),
  "mcintyre-low": pose([-560, 150, 3], [-548, 90, 25]),
  "mcconnell-door1": pose([-30, -195, 1.8], [-48, -222, 3]),
  "mcconnell-door2": pose([-15, -215, 1.8], [-45, -225, 3]),
  "mcintyre-under": pose([-520, 150, 2], [-548, 100, 20]),
  "burnside-air": pose([70, -40, 70], [30, -105, 15]),
};

const out = process.argv[2] ?? "artifacts/towers";
const only = process.argv[3] ?? "";
const port = Number(process.env.SHOTS_PORT ?? 4510);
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
