/**
 * Review shots for the five Commons red-brick houses and 1140 Pine (review 7): street front, two 3/4 views, a
 * high view and a close view each, from world-coordinate poses computed from each house's front wall, with the
 * dev server. Usage: SHOTS_PORT=4611 node tools/houses2-shots.ts [outDir] [house ...]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import type { Pose } from "../src/render/poses.ts";

type P = [number, number];
interface House { a: P; b: P; dist: number; side: number; height: number }
const frame = (axis: P, origin: P) => {
  const l = Math.hypot(...axis);
  const [ax, az] = [axis[0] / l, axis[1] / l];
  return ([s, d]: P): P => [s * ax - d * az + origin[0], s * az + d * ax + origin[1]];
};
const lady = frame([15.31, -22.36], [-507.42, -38.42]);
const stab = frame([18.56, -26.67], [-480.96, 10.9]);
const pine = frame([9.66, -35.63], [-573.65, -237.33]);
// a to b is the front wall's direction; the outward normal is (along z, -along x), as in `edgeWall`.
const HOUSES: Record<string, House> = {
  davis: { a: [-582.04, 163.4], b: [-573.66, 151.91], dist: 20, side: 14, height: 3 },
  hosmer: { a: [-502.55, 193.05], b: [-521.91, 219.93], dist: 24, side: 20, height: 3 },
  meredith: { a: [-504.9, -18.26], b: [-513.39, -4.89], dist: 18, side: 12, height: 3 },
  lady: { a: lady([0, 0]), b: lady([27.1, 0]), dist: 24, side: 16, height: 3 },
  stables: { a: stab([0, -13]), b: stab([32.49, -13]), dist: 16, side: 14, height: 3 },
  pine: { a: pine([0, 0]), b: pine([36.92, 0]), dist: 24, side: 20, height: 3 },
};

const poses = (h: House): Record<string, Pose> => {
  const len = Math.hypot(h.b[0] - h.a[0], h.b[1] - h.a[1]);
  const al: P = [(h.b[0] - h.a[0]) / len, (h.b[1] - h.a[1]) / len];
  const out: P = [al[1], -al[0]];
  const mid: P = [(h.a[0] + h.b[0]) / 2, (h.a[1] + h.b[1]) / 2];
  const at = (u: number, o: number): P => [mid[0] + al[0] * u + out[0] * o, mid[1] + al[1] * u + out[1] * o];
  const make = (e: P, t: P, eh: number, th: number): Pose => ({ eye: { x: e[0], z: e[1], height: eh }, target: { x: t[0], z: t[1], height: th } });
  return {
    front: make(at(0, h.dist), mid, h.height, 8),
    left: make(at(-h.side * 1.4, h.dist * 0.9), mid, h.height + 2, 7),
    right: make(at(h.side * 1.4, h.dist * 0.9), mid, h.height + 2, 7),
    high: make(at(0, h.dist * 1.1), mid, 22, 5),
    close: make(at(0, h.dist * 0.6), mid, 2.5, 8),
  };
};

const out = process.argv[2] ?? "artifacts/houses2";
const which = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(HOUSES);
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
  await page.goto(`${url}?pose=vista`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
  for (const name of which) {
    for (const [view, pose] of Object.entries(poses(HOUSES[name]!))) {
      await page.evaluate((p) => new Promise<void>((done) => {
        window.__sim!.lookFrom(p);
        requestAnimationFrame(() => requestAnimationFrame(() => done()));
      }), pose);
      await page.waitForTimeout(2000);
      await page.screenshot({ path: `${out}/${name}-${view}.png` });
      console.log(`saved ${out}/${name}-${view}.png`);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
