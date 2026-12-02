/**
 * Review screenshots for the residences north-west of Forbes Field (Molson Hall, McConnell Hall,
 * Bishop Mountain Hall) and Percival Molson Stadium's winter look, at free camera poses through
 * `window.__sim.lookFrom`, no HUD and no names.
 * Usage: node tools/athletics-residences-shots.ts [outDir] [only-name-prefix]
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
  "bishop-street": pose([-608, -750, 2], [-636, -764, 5]),
  "bishop-34": pose([-612, -738, 16], [-636, -764, 5]),
  "molson-street": pose([-622, -792, 2.5], [-652, -816, 12]),
  "molson-34": pose([-622, -786, 20], [-652, -816, 10]),
  "mcconnell-street": pose([-560, -768, 2.5], [-590, -791, 12]),
  "mcconnell-34": pose([-560, -762, 22], [-590, -791, 10]),
  "zone-air": pose([-520, -730, 95], [-615, -790, 15]),
  "stadium-air": pose([-405, -600, 80], [-410, -710, 0]),
  "stadium-field-lines": pose([-402, -672, 6], [-410, -712, 0]),
};

const out = process.argv[2] ?? "artifacts/athletics-residences";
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
