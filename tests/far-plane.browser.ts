/**
 * Far plane at altitude, in the built game: from each corner of the playable bounds at 0, 200 and 400 m above the
 * ground the camera looks straight at the farthest point of the sky backdrop (a `?pose=` view moved with
 * `__sim.lookFrom`, no player, no HUD), and straight down. The screenshots go to artifacts/far-plane/ (not committed)
 * for a look at clipped sky, clipped backdrop and z-fighting. Headless Chrome with software GL (never a window).
 * The numbers are asserted in tests/render-sky.test.ts; this adds that the picture agrees: the farthest point is drawn.
 * Run `npm run build && node tests/far-plane.browser.ts`.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { CAMERA_FAR } from "../src/render/cameraFar.ts";
import { backdrop } from "../src/render/layers/skyBackdrop.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import { loadRealWorld } from "./helpers.ts";

const world = await loadRealWorld();
const { minX, minZ, cellSize, cols, rows } = world.terrain;
const rect = { minX, minZ, maxX: minX + (cols - 1) * cellSize, maxZ: minZ + (rows - 1) * cellSize };
const { positions } = backdrop({ rect, edgeHeight: (x, z) => sampleTerrain(world.terrain, x, z) });
const ground = (x: number, z: number): number => sampleTerrain(world.terrain, x, z);

mkdirSync("artifacts/far-plane", { recursive: true });
const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(new URL("?pose=vista", web.resolvedUrls!.local[0]!).href);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 120_000 });
  await page.addStyleTag({ content: "#credits { display: none }" });

  const look = (eye: { x: number; z: number; height: number }, target: { x: number; z: number; height: number }): Promise<void> =>
    page.evaluate((pose) => window.__sim!.lookFrom(pose), { eye, target });
  const shoot = async (name: string): Promise<void> => {
    await page.waitForTimeout(700);
    await page.screenshot({ path: `artifacts/far-plane/${name}.png` });
  };

  const { minX: bx0, minZ: bz0, maxX: bx1, maxZ: bz1 } = world.bounds;
  const corners: Record<string, [number, number]> = { sw: [bx0, bz1], se: [bx1, bz1], nw: [bx0, bz0], ne: [bx1, bz0] };
  for (const [name, [x, z]] of Object.entries(corners)) {
    for (const altitude of [0, 200, 400]) {
      const eyeY = ground(x, z) + 2 + altitude;
      let far = { d: 0, x: 0, y: 0, z: 0 };
      for (let i = 0; i < positions.length; i += 3) {
        const d = Math.hypot(positions[i]! - x, positions[i + 1]! - eyeY, positions[i + 2]! - z);
        if (d > far.d) far = { d, x: positions[i]!, y: positions[i + 1]!, z: positions[i + 2]! };
      }
      assert.ok(far.d < CAMERA_FAR - 50, `${name} at ${altitude} m: farthest backdrop point ${far.d.toFixed(0)} m is too near the far plane ${CAMERA_FAR}`);
      // Aim at the farthest point from a little before it, so the point is the middle of the picture. The target
      // height is above the terrain at the target, which the game clamps at the edge of its grid.
      const t = 0.98;
      const tx = x + (far.x - x) * t, tz = z + (far.z - z) * t, ty = eyeY + (far.y - eyeY) * t;
      await look({ x, z, height: 2 + altitude }, { x: tx, z: tz, height: ty - ground(tx, tz) });
      await shoot(`${name}-${altitude}m-farthest`);
      console.log(`ok   ${name} ${altitude} m: farthest backdrop point ${far.d.toFixed(0)} m (far plane ${CAMERA_FAR}) is aimed at`);
    }
    // Straight down from 400 m: the ground, its layers and the roofs all at a long distance (depth precision).
    await look({ x, z, height: 402 }, { x: x + (x < 0 ? 6 : -6), z: z + (z < 0 ? 6 : -6), height: 0 });
    await shoot(`${name}-400m-down`);
  }
  // The middle of the campus, 400 m up: coplanar layers at the longest range that matters, then the horizon.
  await look({ x: -100, z: -100, height: 400 }, { x: -100, z: -140, height: 0 });
  await shoot("centre-400m-down");
  await look({ x: -100, z: -100, height: 400 }, { x: 400, z: 400, height: 0 });
  await shoot("centre-400m-horizon");
} finally {
  await browser.close();
  await web.close();
}
assert.deepEqual(problems, [], `page errors: ${problems.join("; ")}`);
console.log("far plane browser check passed");
