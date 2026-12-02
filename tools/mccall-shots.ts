/**
 * Review screenshots of McCall MacBain House from poses given in the landmark's own frame
 * (s along Sherbrooke, d into the block). Usage: node tools/mccall-shots.ts [outDir] [dev|preview]
 * "dev" (the default) serves the sources, so no build is needed; "preview" serves dist/.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import { MCCALL_AXIS, MCCALL_CORNER } from "../src/render/landmarks/mccall.ts";
import type { Pose } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/mccall";
const mode = process.argv[3] ?? "dev";
const port = Number(process.env.SHOTS_PORT ?? 4531);
const CORNER = { x: MCCALL_CORNER[0], z: MCCALL_CORNER[1] };
const len = Math.hypot(...MCCALL_AXIS);
const [ax, az] = [MCCALL_AXIS[0] / len, MCCALL_AXIS[1] / len];
const world = (s: number, d: number, height: number): Pose["eye"] =>
  ({ x: CORNER.x + s * ax - d * az, z: CORNER.z + s * az + d * ax, height });
const pose = (eye: [number, number, number], target: [number, number, number]): Pose =>
  ({ eye: world(...eye), target: world(...target) });

const VIEWS: Record<string, Pose> = {
  door: pose([5, -9, 1.7], [6, 0, 4.5]),
  close: pose([6, -3.5, 1.7], [6, 0, 3]),
  corner: pose([-13, -11, 1.8], [4, 6, 8]),
  avenue: pose([-12, 22, 1.8], [2, 6, 7]),
  threeq: pose([-18, -16, 6], [6, 6, 9]),
  neighbour: pose([36, -14, 2], [42, 0, 9]),
  rings: pose([14, -12, 1.8], [24, -4.6, 5.5]),
  aerial: pose([-35, -35, 40], [14, 8, 6]),
  back: pose([40, 44, 14], [12, 12, 8]),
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
  const extra = process.env.EXTRA ?? "";
  for (const [name, view] of Object.entries(VIEWS)) {
    if (only && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("pageerror", (error) => problems.push(`${name}: ${error.message}`));
    await page.goto(`${url}?pose=vista${extra}`);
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
  await ("close" in server ? server.close() : Promise.resolve());
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
