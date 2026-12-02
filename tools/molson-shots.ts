/**
 * Review screenshots for Percival Molson Stadium, the Sports Complex (Currie Gymnasium & Armoury)
 * and Douglas Hall, at free camera poses through `window.__sim.lookFrom`, no HUD and no names.
 * Usage: node tools/molson-shots.ts [outDir] [only-name-prefix]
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
  "stadium-air-south": pose([-405, -560, 70], [-410, -720, 0]),
  "stadium-air-nw": pose([-520, -820, 60], [-410, -700, 5]),
  "stadium-air-west": pose([-560, -700, 45], [-420, -705, 5]),
  "stadium-field-west-stand": pose([-440, -700, 2.5], [-500, -705, 10]),
  "stadium-field-east-stand": pose([-440, -700, 2.5], [-345, -700, 10]),
  "stadium-field-lines": pose([-402, -672, 1.7], [-412, -742, 0.2]),
  "stadium-field-lines2": pose([-402, -672, 6], [-410, -712, 0]),
  "stadium-track-corner": pose([-370, -770, 3], [-430, -690, 3]),
  "stadium-from-south-end": pose([-405, -650, 2.5], [-410, -760, 8]),
  "douglas-air": pose([-470, -640, 45], [-540, -705, 8]),
  "douglas-courtyard": pose([-535, -705, 8], [-520, -735, 8]),
  "douglas-west": pose([-600, -700, 5], [-545, -702, 8]),
  "currie-street": pose([-290, -652, 2.5], [-312, -652, 9]),
  "currie-34": pose([-275, -625, 8], [-312, -655, 8]),
  "currie-air": pose([-250, -600, 55], [-320, -690, 5]),
  "complex-air-north": pose([-250, -840, 60], [-320, -740, 5]),
};

const out = process.argv[2] ?? "artifacts/molson";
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
