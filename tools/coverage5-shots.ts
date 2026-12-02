/**
 * Review screenshots of the campus-coverage-5 buildings, from poses in
 * local world metres. Usage: node tools/coverage5-shots.ts [outDir] [dev|preview]; ONLY=name,name
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import type { Pose } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/coverage5";
const mode = process.argv[3] ?? "dev";
const port = Number(process.env.SHOTS_PORT ?? 4617);
const p = (x: number, z: number, height: number): Pose["eye"] => ({ x, z, height });
const pose = (eye: [number, number, number], target: [number, number, number]): Pose => ({ eye: p(...eye), target: p(...target) });

const VIEWS: Record<string, Pose> = {
  "genome-street": pose([-352, -330, 1.7], [-315, -358, 10]),
  "genome-threeq": pose([-300, -310, 14], [-317, -359, 12]),
  "genome-aerial": pose([-290, -320, 70], [-317, -359, 0]),
  "cours-street": pose([60, 340, 1.7], [110, 310, 18]),
  "cours-threeq": pose([215, 420, 40], [142, 313, 18]),
  "cours-aerial": pose([60, 360, 110], [142, 313, 0]),
  "res-street": pose([-70, -740, 1.7], [-34, -794, 20]),
  "res-threeq": pose([-90, -770, 25], [-34, -794, 20]),
  "res-aerial": pose([-90, -740, 100], [-34, -794, 0]),
  "pavs-street": pose([-470, -490, 1.7], [-511, -530, 20]),
  "pavs-threeq": pose([-450, -540, 30], [-511, -530, 20]),
  "pavs-aerial": pose([-460, -480, 110], [-511, -530, 0]),
  "adma-street": pose([-420, -450, 1.7], [-461, -486, 12]),
  "adma-threeq": pose([-410, -470, 25], [-461, -486, 12]),
  "adma-aerial": pose([-410, -440, 100], [-461, -486, 0]),
  "mni-street": pose([-400, -640, 1.7], [-450, -615, 15]),
  "mni-threeq": pose([-390, -650, 30], [-450, -615, 15]),
  "mni-aerial": pose([-390, -580, 120], [-450, -615, 0]),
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
    await page.addInitScript((prefs) => localStorage.setItem("mcgill.hud.v1", JSON.stringify(prefs)), { time: "day", weather: "clear", season: "summer" });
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
