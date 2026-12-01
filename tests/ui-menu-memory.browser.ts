/** UX-201.5. Run `npm run build && node tests/ui-menu-memory.browser.ts` in Chrome. */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";

const MiB = 1024 ** 2;
const cycles = 20;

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
  const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
    const cdp = await page.context().newCDPSession(page);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(server.resolvedUrls!.local[0]!);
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
    for (let warm = 0; warm < 3; warm++) await menuCycle(page);
    const baseline = await measure();
    console.log(JSON.stringify({ cycle: 0, ...baseline }));
    for (let cycle = 1; cycle <= cycles; cycle++) {
      await menuCycle(page);
      if (cycle % 5 !== 0) continue;
      const sample = await measure();
      console.log(JSON.stringify({ cycle, ...sample }));
      assert.equal(sample.documents, baseline.documents, "retained documents");
      assert.ok(sample.nodes <= baseline.nodes + 32, "retained DOM nodes");
      assert.equal(sample.jsEventListeners, baseline.jsEventListeners, "retained event listeners");
      assert.deepEqual(sample.renderer, baseline.renderer, "allocated WebGL geometries and textures");
      assert.ok(sample.heapMiB <= baseline.heapMiB + Math.max(2, baseline.heapMiB * 0.05), "retained JS heap");
    }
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
