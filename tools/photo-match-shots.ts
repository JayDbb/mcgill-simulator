/**
 * Review shots for the Strathcona Anatomy and Redpath Hall photo matches, summer day, with the dev server.
 * Usage: SHOTS_PORT=4511 node tools/photo-match-shots.ts outDir name=ex,ez,eh,tx,tz,th ...
 * Coordinates are world metres (x, z, height above ground); keep the eye outside every footprint.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { pointInRings } from "../src/core/geometry2d.ts";
import { decodeWorld } from "../src/pack/worldPack.ts";

const out = process.argv[2] ?? "artifacts/pm";
const shots = process.argv.slice(3).map((arg) => {
  const [name, nums] = arg.split("=");
  const [ex, ez, eh, tx, tz, th] = nums!.split(",").map(Number);
  return { name: name!, pose: { eye: { x: ex!, z: ez!, height: eh! }, target: { x: tx!, z: tz!, height: th! } } };
});
// From inside a footprint the walls are back-face culled and what is left (ledges, sills, piers) hangs in the
// sky as thin diagonal lines and dark boxes (landmark review 6: both "sky artefact" poses were inside a solid).
// The game keeps its camera out of solids, so a pose in one is a bad pose, not a rendering fault.
const world = decodeWorld(new Uint8Array(gunzipSync(readFileSync("public/data/pack/world.pack.gz"))));
for (const { name, pose } of shots) {
  const hit = world.buildings.find((b) => b.solid && pointInRings(pose.eye.x, pose.eye.z, b.rings));
  if (hit) console.warn(`WARNING ${name}: the eye (${pose.eye.x}, ${pose.eye.z}) is inside ${hit.name ?? hit.id}; expect sky artefacts`);
}
const server = await createServer({ server: { port: Number(process.env.SHOTS_PORT ?? 4511), strictPort: false }, logLevel: "warn" });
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
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title, #boot { display: none !important; }" });
  for (const { name, pose } of shots) {
    await page.evaluate((p) => new Promise<void>((done) => {
      window.__sim!.lookFrom(p);
      requestAnimationFrame(() => requestAnimationFrame(() => done()));
    }), pose);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
