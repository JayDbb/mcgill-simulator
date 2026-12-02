/**
 * Low-angle shots round a building on a slope, to check that no wall or base course hovers above the grass.
 * Usage: SHOTS_PORT=4711 node tools/floating-shots.ts outDir way/123 [way/456 ...]
 * Poses are computed from the footprint in the world pack: four eyes 1.3 m above the ground (downhill, both
 * sides, uphill), 5 m or more outside the farthest corner, looking at the centroid. `name:x,z,radius` also works.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { pointInRings } from "../src/core/geometry2d.ts";
import { decodeWorld } from "../src/pack/worldPack.ts";
import { sampleTerrain } from "../src/world/terrain.ts";

const out = process.argv[2] ?? "artifacts/floating";
const world = decodeWorld(new Uint8Array(gunzipSync(readFileSync("public/data/pack/world.pack.gz"))));
interface Shot { name: string; pose: { eye: { x: number; z: number; height: number }; target: { x: number; z: number; height: number } } }
const shots: Shot[] = [];
for (const arg of process.argv.slice(3)) {
  const [id, spec] = arg.split(":");
  let cx = 0, cz = 0, r = 0;
  if (spec) {
    [cx, cz, r] = spec.split(",").map(Number) as [number, number, number];
  } else {
    const b = world.buildings.find((w) => w.id === id);
    if (!b) { console.warn(`no building ${id}`); continue; }
    const ring = b.rings[0]!;
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) { cx += ring[i * 2]! / n; cz += ring[i * 2 + 1]! / n; }
    for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(ring[i * 2]! - cx, ring[i * 2 + 1]! - cz));
  }
  const gx = sampleTerrain(world.terrain, cx + 3, cz) - sampleTerrain(world.terrain, cx - 3, cz);
  const gz = sampleTerrain(world.terrain, cx, cz + 3) - sampleTerrain(world.terrain, cx, cz - 3);
  const down = Math.atan2(-gz, -gx);
  [0, 1, -1, 2].forEach((k, i) => {
    const a = down + (k * Math.PI) / 2;
    for (let extra = 0; extra < 6; extra++) {
      const d = r + 5 + extra * 2;
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (world.buildings.some((w) => w.solid && pointInRings(x, z, w.rings))) continue;
      shots.push({ name: `${id!.replace(/\W/g, "_")}-${["down", "left", "right", "up"][i]}`, pose: { eye: { x, z, height: 1.3 }, target: { x: cx, z: cz, height: 2 } } });
      break;
    }
  });
}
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
  await page.goto(`${url}?pose=vista`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
  for (const { name, pose } of shots) {
    await page.evaluate((p) => new Promise<void>((done) => {
      window.__sim!.lookFrom(p);
      requestAnimationFrame(() => requestAnimationFrame(() => done()));
    }), pose);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
