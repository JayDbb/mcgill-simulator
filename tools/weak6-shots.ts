/**
 * Review shots for Wong, Pavillon S, the Administrative Pavilion and Duff Medical, from world-coordinate poses,
 * with the dev server so that no build is needed.
 * Usage: SHOTS_PORT=4611 node tools/weak6-shots.ts [outDir] [poseName ...]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import type { Pose } from "../src/render/poses.ts";

const v = (eye: [number, number, number], target: [number, number, number]): Pose => ({
  eye: { x: eye[0], z: eye[1], height: eye[2] },
  target: { x: target[0], z: target[1], height: target[2] },
});

const POSES: Record<string, Pose> = {
  "wong-front": v([-268, -372, 3], [-240, -335, 9]),
  "wong-air": v([-200, -333, 22], [-245, -333, 12]),
  "wong-3q-w": v([-297, -303, 14], [-250, -320, 12]),
  "wong-wing": v([-297, -380, 20], [-272, -338, 18]),
  "duff-front": v([-365, -503, 6], [-395, -550, 18]),
  "duff-door": v([-400, -508, 7], [-395, -530, 14]),
  "duff-door2": v([-378, -512, 6], [-395, -530, 10]),
  "duff-3q": v([-355, -486, 12], [-395, -555, 18]),
  "duff-far": v([-315, -555, 14], [-395, -555, 18]),
  "duff-n": v([-409, -634, 12], [-395, -555, 18]),
  "pavs-front": v([-480, -612, 6], [-502, -578, 12]),
  "pavs-3q": v([-454, -593, 12], [-502, -578, 14]),
  "pavs-w": v([-615, -525, 20], [-515, -525, 22]),
  "pavs-e": v([-415, -525, 20], [-515, -525, 22]),
  "pavs-s": v([-515, -446, 18], [-515, -525, 22]),
  "pavs-nw": v([-576, -576, 20], [-515, -525, 22]),
  "admin-front": v([-493, -437, 5], [-473, -466, 10]),
  "admin-3q": v([-440, -440, 10], [-473, -480, 10]),
  "admin-e": v([-395, -495, 14], [-470, -495, 14]),
  "admin-s": v([-456, -416, 14], [-470, -495, 14]),
  "admin-w": v([-531, -444, 14], [-470, -495, 14]),
  "admin-n": v([-484, -574, 16], [-470, -495, 14]),
};

const out = process.argv[2] ?? "artifacts/weak6";
const names = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(POSES);
const server = await createServer({ server: { port: Number(process.env.SHOTS_PORT ?? 4611), strictPort: false }, logLevel: "warn" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
try {
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const [time, weather, season] = (process.env.LOOK ?? "day,clear,summer").split(",");
  await page.addInitScript((prefs) => localStorage.setItem("mcgill.hud.v1", JSON.stringify(prefs)), { time, weather, season });
  page.on("pageerror", (error) => console.error(error.message));
  await page.goto(`${url}?pose=vista${process.env.EXTRA ?? ""}`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
  for (const name of names) {
    await page.evaluate((pose) => new Promise<void>((done) => {
      window.__sim!.lookFrom(pose);
      requestAnimationFrame(() => requestAnimationFrame(() => done()));
    }), POSES[name]!);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
