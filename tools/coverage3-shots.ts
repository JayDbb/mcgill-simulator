/**
 * Review screenshots of the Faculty of Education and the Stewart Biology Building, from poses in
 * local world metres. Usage: node tools/coverage3-shots.ts [outDir] [dev|preview]; ONLY=name,name
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import type { Pose } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/coverage3";
const mode = process.argv[3] ?? "dev";
const port = Number(process.env.SHOTS_PORT ?? 4617);
const p = (x: number, z: number, height: number): Pose["eye"] => ({ x, z, height });
const pose = (eye: [number, number, number], target: [number, number, number]): Pose => ({ eye: p(...eye), target: p(...target) });

const VIEWS: Record<string, Pose> = {
  "edu-street": pose([-418, -58, 1.7], [-401, -78, 8]),
  "edu-threeq": pose([-452, -60, 8], [-390, -75, 11]),
  "edu-threeq2": pose([-330, -125, 9], [-382, -70, 10]),
  "edu-aerial": pose([-445, -120, 70], [-380, -70, 0]),
  "stew-street": pose([-413, 120, 1.7], [-449, 97, 15]),
  "stew-threeq": pose([-410, 40, 10], [-455, 95, 17]),
  "stew-threeq2": pose([-430, 175, 10], [-465, 130, 17]),
  "stew-aerial": pose([-410, 160, 90], [-465, 115, 0]),
};

const server = mode === "preview"
  ? await preview({ preview: { port, strictPort: false }, logLevel: "warn" })
  : await createServer({ server: { port, strictPort: false }, logLevel: "warn" }).then((s) => s.listen());
const url = "resolvedUrls" in server && server.resolvedUrls ? server.resolvedUrls.local[0]! : `http://localhost:${port}/`;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
const problems: string[] = [];
try {
  mkdirSync(out, { recursive: true });
  const only = process.env.ONLY?.split(",");
  for (const [name, view] of Object.entries(VIEWS)) {
    if (only && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("pageerror", (error) => problems.push(`${name}: ${error.message}`));
    await page.goto(`${url}?pose=vista`);
    await page.locator("body[data-pose-ready]").waitFor({ timeout: 120_000 });
    await page.evaluate((v) => window.__sim!.lookFrom(v), view);
    await page.waitForTimeout(2500);
    await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
    await page.screenshot({ path: `${out}/${name}.png` });
    await page.close();
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await ("close" in server ? server.close() : Promise.resolve());
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
