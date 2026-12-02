/**
 * Review shots for La Citadelle, Sherbrooke 680, Adams and James Administration: each building's longest
 * faces from 35 m out plus a 3/4 view, from world-coordinate poses derived from the pack footprints.
 * Usage: SHOTS_PORT=4711 node tools/blocks-shots.ts [outDir] [wayId ...]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { loadRealWorld } from "../tests/helpers.ts";
import type { Pose } from "../src/render/poses.ts";

const NAMES: Record<string, string> = {
  "way/340072817": "citadelle", "way/372921057": "sherbrooke680", "way/112976640": "adams", "way/21340759": "james",
};
const DIST = Number(process.env.DIST ?? 35);
const world = await loadRealWorld();
const out = process.argv[2] ?? "artifacts/blocks";
const ids = process.argv.slice(3).length ? process.argv.slice(3) : Object.keys(NAMES);
const poses: Record<string, Pose> = {};
for (const id of ids) {
  const b = world.buildings.find((x) => x.id === id)!;
  const r = b.rings[0]!;
  const pts = Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2]!, r[i * 2 + 1]!] as const);
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const edges = pts.map((p, i) => ({ a: p, b: pts[(i + 1) % pts.length]! }))
    .map(({ a, b }) => ({ a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) })).sort((x, y) => y.len - x.len).slice(0, 4);
  const h = Math.min(b.height, Number(process.env.TGT ?? 30));
  edges.forEach((e, i) => {
    const mx = (e.a[0] + e.b[0]) / 2, mz = (e.a[1] + e.b[1]) / 2;
    let nx = -(e.b[1] - e.a[1]) / e.len, nz = (e.b[0] - e.a[0]) / e.len;
    if ((mx + nx - cx) ** 2 + (mz + nz - cz) ** 2 < (mx - cx) ** 2 + (mz - cz) ** 2) { nx = -nx; nz = -nz; }
    poses[`${NAMES[id]}-f${i}`] = { eye: { x: mx + nx * DIST, z: mz + nz * DIST, height: Number(process.env.EYE ?? 4) }, target: { x: mx, z: mz, height: h * 0.5 } };
    if (i < 2) poses[`${NAMES[id]}-3q${i}`] = { eye: { x: mx + nx * DIST * 1.2 + (e.b[0] - e.a[0]) / e.len * DIST * 0.6, z: mz + nz * DIST * 1.2 + (e.b[1] - e.a[1]) / e.len * DIST * 0.6, height: 12 }, target: { x: cx, z: cz, height: h * 0.5 } };
  });
}
const v = (eye: [number, number, number], target: [number, number, number]): Pose => ({
  eye: { x: eye[0], z: eye[1], height: eye[2] },
  target: { x: target[0], z: target[1], height: target[2] },
});
// Hand-placed: James Administration's south front (outline edge (-138.7,-264.6)-(-153.2,-242.8)), seen from the Lower Field side.
Object.assign(poses, {
  "james-front": v([-120, -237, 3.5], [-146, -254, 10]),
  "james-front-far": v([-105, -225, 6], [-146, -254, 12]),
  "citadelle-top": v([300, -300, 190], [319, -390, 62]),
  "sherbrooke680-top": v([250, -40, 125], [184, -87, 62]),
  "james-front-3q": v([-125, -275, 6], [-148, -254, 10]),
});
const only = process.env.ONLY?.split(",");
const names = Object.keys(poses).filter((n) => !only || only.some((o) => n.includes(o)));
const server = await createServer({ server: { port: Number(process.env.SHOTS_PORT ?? 4711), strictPort: false }, logLevel: "warn" });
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
    }), poses[name]!);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
