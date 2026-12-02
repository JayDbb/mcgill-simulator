/**
 * UX-201.5. Run `npm run build && node tests/ui-menu-memory.browser.ts` in Chrome.
 *
 * Chrome draws on the real GPU (`--use-angle=gl`, headless, no window). On the software renderer
 * (SwiftShader) every click waits for several slow frames and a cycle takes about 45 s, against
 * about 1 s on a GPU, so the time limit is set per cycle for the renderer found and scales with
 * CYCLES (default 20). The assertions are the same on both.
 */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";

const MiB = 1024 ** 2;
const cycles = Number(process.env.CYCLES ?? 20);
const WARM_CYCLES = 3;
const SAMPLE_EVERY = Number(process.env.SAMPLE_EVERY ?? 5);
const SOFTWARE = /swiftshader|llvmpipe|softpipe|software/i;

async function play(page: Page): Promise<void> {
  await page.locator("#play").click();
  await page.locator("#minimap").waitFor();
}

async function menuCycle(page: Page): Promise<void> {
  await page.locator("#settings-open").click();
  await page.locator("#settings-resume").click();
  await page.locator("#settings-open").click();
  await page.locator("#settings-main-menu").click();
  await page.locator("#title").waitFor();
  assert.ok(await page.locator("#hud").isHidden());
  assert.ok(await page.locator("#play").evaluate((button) => button === document.activeElement));
  await play(page);
}

const server = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
try {
  const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
    const cdp = await page.context().newCDPSession(page);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(server.resolvedUrls!.local[0]!);
    const gpu = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2")!;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    });
    const software = SOFTWARE.test(gpu);
    // Per cycle: about 1 s on a GPU, about 45 s on SwiftShader; the limit is three times that.
    const perCycleMs = software ? 150_000 : 10_000;
    const limitMs = 120_000 + (WARM_CYCLES + cycles) * perCycleMs;
    page.setDefaultTimeout(Math.min(limitMs, software ? 120_000 : 30_000));
    const watchdog = setTimeout(() => {
      console.error(`ui-menu-memory: over its ${limitMs / 1000} s limit for ${cycles} cycles on ${gpu}`);
      process.exit(1);
    }, limitMs);
    watchdog.unref();
    console.log(JSON.stringify({ renderer: gpu, software, cycles, limitSeconds: limitMs / 1000 }));
    await play(page);
    const measure = async () => {
      await page.evaluate(() => new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }));
      await cdp.send("HeapProfiler.collectGarbage");
      const { usedSize } = await cdp.send("Runtime.getHeapUsage");
      const { documents, nodes, jsEventListeners } = await cdp.send("Memory.getDOMCounters");
      const renderer = await page.evaluate(() => window.__sim!.snapshot().rendererMemory);
      return { heapMiB: usedSize / MiB, documents, nodes, jsEventListeners, renderer };
    };

    // Warm the graphics resources, title and settings before taking the retained baseline.
    for (let warm = 0; warm < WARM_CYCLES; warm++) await menuCycle(page);
    const baseline = await measure();
    console.log(JSON.stringify({ cycle: 0, ...baseline }));
    for (let cycle = 1; cycle <= cycles; cycle++) {
      await menuCycle(page);
      if (cycle % SAMPLE_EVERY !== 0 && cycle !== cycles) continue;
      const sample = await measure();
      console.log(JSON.stringify({ cycle, ...sample }));
      assert.equal(sample.documents, baseline.documents, "retained documents");
      assert.ok(sample.nodes <= baseline.nodes + 32, "retained DOM nodes");
      assert.equal(sample.jsEventListeners, baseline.jsEventListeners, "retained event listeners");
      assert.deepEqual(sample.renderer, baseline.renderer, "allocated WebGL geometries and textures");
      assert.ok(sample.heapMiB <= baseline.heapMiB + Math.max(2, baseline.heapMiB * 0.05), "retained JS heap");
    }
    clearTimeout(watchdog);
    const state = await page.evaluate(() => window.__sim!.snapshot());
    assert.ok(Math.hypot(state.position.x - PLAY_SPAWN.x, state.position.z - PLAY_SPAWN.z) < 0.5);
    assert.equal(state.cameraPreset, "explore");
    assert.equal(state.firstPerson, false);
    assert.deepEqual(errors, [], "browser errors");
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
