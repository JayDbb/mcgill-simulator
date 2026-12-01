/**
 * TEST-504.5: a long browser session driven by real keyboard and mouse input against the
 * production build. Any console error or warning fails it. Run `npm run build` first.
 * SESSION_MINUTES (default 10), SESSION_SEED and SESSION_PORT change the run.
 */
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { pointInRings } from "../src/core/geometry2d.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import { loadRealWorld } from "../tests/helpers.ts";
import { random } from "../tests/robustness.ts";
import { consoleProblem, isSwiftShaderStall, webglRenderer } from "./console-filter.ts";

const minutes = Number(process.env.SESSION_MINUTES ?? 10);
const next = random(Number(process.env.SESSION_SEED ?? 504));
const world = await loadRealWorld();
const solids = world.buildings.filter((b) => b.solid);

const server = await preview({ preview: { port: Number(process.env.SESSION_PORT ?? 0), strictPort: false }, logLevel: "warn" });
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
const problems: string[] = [];
let ignored = 0;
const renderer = await webglRenderer(browser);

function watch(page: Page): void {
  page.on("console", (m) => {
    // The SwiftShader stall warning that tools/smoke.ts also allows; counted and reported.
    if (isSwiftShaderStall(m.type(), m.text(), renderer)) ignored++;
    const problem = consoleProblem({ type: m.type(), text: m.text(), url: m.location().url }, renderer);
    if (problem) problems.push(problem);
  });
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("crash", () => problems.push("page crashed"));
  page.on("requestfailed", (r) => problems.push(`request failed: ${r.url()}`));
}

const count = { actions: 0, teleports: 0, mapOpens: 0, settingsOpens: 0, jumps: 0, drags: 0, samples: 0, airborne: 0 };
const kinds = new Set<string>();
let metres = 0;
let heights = [Infinity, -Infinity];

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  watch(page);
  const snapshot = (): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
  await page.goto(url);
  await page.waitForFunction(() => {
    const play = document.getElementById("play") as HTMLButtonElement | null;
    return !!play && !play.disabled;
  }, undefined, { timeout: 60_000 });
  await page.locator("#play").click();
  await page.locator("#minimap").waitFor({ state: "visible", timeout: 30_000 });
  await page.waitForTimeout(1200);

  const began = Date.now();
  let last = await snapshot();
  const sample = async (): Promise<void> => {
    const now = await snapshot();
    const { x, y, z } = now.position;
    count.samples++;
    if (now.mode !== "ground") count.airborne++;
    const moved = Math.hypot(x - last.position.x, z - last.position.z);
    metres += moved;
    heights = [Math.min(heights[0]!, y), Math.max(heights[1]!, y)];
    const where = `at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`;
    if (y < sampleTerrain(world.terrain, x, z) - 1e-6) problems.push(`below terrain ${where}`);
    if (solids.some((b) => pointInRings(x, z, b.rings))) problems.push(`inside a building ${where}`);
    if (now.cameraInsideBuilding) problems.push(`camera inside a building ${where}`);
    last = now;
  };

  /** Holds real keys for a while, sampling the game as it goes. */
  const hold = async (keys: string[], ms: number): Promise<void> => {
    for (const key of keys) await page.keyboard.down(key);
    for (let t = 0; t < ms; t += 250) {
      await page.waitForTimeout(250);
      await sample();
    }
    for (const key of keys) await page.keyboard.up(key);
  };

  const drag = async (): Promise<void> => {
    count.drags++;
    const x = 640 + (next() * 2 - 1) * 200;
    await page.mouse.move(x, 360);
    await page.mouse.down();
    await page.mouse.move(x + (next() * 2 - 1) * 900, 360 + (next() * 2 - 1) * 250, { steps: 8 });
    await page.mouse.up();
    await page.mouse.wheel(0, (next() * 2 - 1) * 1200);
    // A drag's click locks the pointer, which would swallow later clicks on the interface.
    await page.waitForTimeout(100);
    await page.evaluate(() => document.exitPointerLock());
    await page.waitForFunction(() => !document.pointerLockElement);
  };

  const teleport = async (): Promise<void> => {
    await page.keyboard.press("KeyM");
    await page.locator("#full-map").waitFor({ state: "visible" });
    count.mapOpens++;
    const box = (await page.locator("#full-map-canvas").boundingBox())!;
    await page.mouse.click(box.x + box.width * (0.1 + next() * 0.8), box.y + box.height * (0.1 + next() * 0.8));
    if (await page.locator("#full-map-teleport").isEnabled()) await page.locator("#full-map-teleport").click();
    // An unwalkable marker is refused and the map stays open.
    await page.waitForTimeout(150);
    if (await page.locator("#full-map").isVisible()) await page.locator("#full-map-close").click();
    else count.teleports++;
    await page.locator("#full-map").waitFor({ state: "hidden" });
    // The buttons keep focus, and the game ignores keys aimed at them.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    last = await snapshot();
  };

  const settings = async (): Promise<void> => {
    await page.locator("#settings-open").click();
    await page.locator("#settings").waitFor({ state: "visible" });
    count.settingsOpens++;
    await page.locator("[data-tab=display]").click();
    if (next() < 0.5) await page.locator("#show-fps").click();
    if (next() < 0.5) await page.locator("#north-up").click();
    if (next() < 0.3) await page.locator("#frame-cap").selectOption({ index: Math.floor(next() * 2) });
    await page.locator("#settings-resume").click();
    await page.locator("#settings").waitFor({ state: "hidden" });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  };

  let reported = 0;
  while (Date.now() - began < minutes * 60_000) {
    count.actions++;
    const roll = next();
    if (roll < 0.6) {
      const keys = [["KeyW", "ArrowUp", "KeyA", "KeyD", "KeyS"][Math.floor(next() ** 2 * 5)]!];
      if (next() < 0.3) keys.push(next() < 0.5 ? "KeyA" : "KeyD");
      if (next() < 0.6) keys.push("ShiftLeft");
      if (next() < 0.25) keys.push("Space");
      keys.forEach((k) => kinds.add(k));
      await hold([...new Set(keys)], 1000 + next() * 5000);
    } else if (roll < 0.72) {
      await page.keyboard.down("KeyW");
      await page.keyboard.down("ShiftLeft");
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press("Space");
        count.jumps++;
        await hold([], 500);
      }
      await page.keyboard.up("KeyW");
      await page.keyboard.up("ShiftLeft");
    } else if (roll < 0.86) await drag();
    else if (roll < 0.96) await teleport();
    else if (roll < 0.98) await settings();
    else if (roll < 0.99) await page.keyboard.press("Backquote");
    else await page.locator("#language").selectOption(next() < 0.5 ? "fr" : "en")
      .then(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()));
    const elapsed = Math.floor((Date.now() - began) / 60_000);
    if (elapsed > reported) {
      reported = elapsed;
      console.log(`minute ${elapsed}: ${metres.toFixed(0)} m, ${problems.length} problems`);
    }
  }
  const elapsed = (Date.now() - began) / 60_000;
  console.log(`session: ${elapsed.toFixed(2)} wall-clock min, ${metres.toFixed(0)} m, height ${heights[0]!.toFixed(1)}..${heights[1]!.toFixed(1)} m, ` +
    `${JSON.stringify(count)}, keys ${[...kinds].join(" ")}, ignored ReadPixels warnings ${ignored}`);
  if (metres < minutes * 50) problems.push(`the player barely moved (${metres.toFixed(0)} m); input is not reaching the game`);
} finally {
  await browser.close();
  await server.close();
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n${problems.slice(0, 40).join("\n")}`);
  process.exit(1);
}
console.log("Session passed: no console errors or warnings.");
