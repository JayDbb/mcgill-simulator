/**
 * PERF-506: the progressive load in the built game, in headless Chrome on a real GPU. Play is pressed as soon as it
 * is enabled; the player walks at once while the rest of the campus is built; nothing is logged as an error; features
 * that need the whole campus wait for it; and when the last ring is built the fixed poses look as they do after a
 * load that made everything first (mean difference under 1 of 255).
 * Run `npm run build && node tests/progressive-load.browser.ts`. Screenshots go to artifacts/ (not committed).
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { chebyshev } from "../src/core/progressive.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const step = (what: string): void => console.log(`ok   ${what}`);
mkdirSync("artifacts", { recursive: true });

const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const watch = (page: Page, problems: string[]): void => {
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console error: ${m.text()}`);
  });
};

try {
  // 1. Play at once, walk at once.
  {
    const problems: string[] = [];
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    page.setDefaultTimeout(120_000);
    watch(page, problems);
    await page.goto(`${url}?load=progressive`);
    await page.locator("#play:enabled").click();
    await page.locator("#minimap").waitFor();
    const first = await snapshot(page);
    assert.equal(first.world.built, false, "Play came after the whole campus was built: nothing progressive to test");
    assert.ok(first.world.ring >= 0, "Play came before ring 0");
    assert.ok(first.world.safeRadius !== null && first.world.safeRadius > 50, `safe radius ${first.world.safeRadius}`);
    step(`Play enabled with the world partly built (ring ${first.world.ring}, safe radius ${first.world.safeRadius?.toFixed(0)} m)`);
    assert.equal(await page.locator("#world-loading").isVisible(), true, "no note that the campus is still loading");
    step("the 'still loading' note is showing");
    // A place beyond what is built is refused, as a teleport out of the world is.
    const far = await page.evaluate(([x, z]) => window.__sim!.place(x!, z!, 0), [-123, -135]);
    assert.equal(far, false, "a teleport to the Arts drive (200 m away) worked while only ring 0 was built");
    step("a teleport beyond the built part is refused");

    // Walk (sprint) from the first moment, for as long as it takes the rest to be built.
    await page.keyboard.down("Shift");
    await page.keyboard.down("KeyW");
    let farthest = 0;
    let outside = 0;
    const began = Date.now();
    for (;;) {
      const s = await snapshot(page);
      const distance = chebyshev(s.position.x, s.position.z, PLAY_SPAWN);
      farthest = Math.max(farthest, distance);
      // The player stays inside what is built, wherever it is going.
      if (!s.world.built && s.world.safeRadius !== null && distance > s.world.safeRadius + 1) outside++;
      if (s.world.built || Date.now() - began > 150_000) break;
      await page.waitForTimeout(100);
    }
    await page.keyboard.up("KeyW");
    await page.keyboard.up("Shift");
    assert.equal(outside, 0, `the player went beyond the safe radius ${outside} times`);
    step(`walked ${farthest.toFixed(0)} m from the spawn while the rest was built, never beyond the safe radius`);
    assert.ok(farthest > 25, `the player hardly moved (${farthest.toFixed(0)} m)`);
    await page.waitForFunction(() => window.__sim!.snapshot().world.built, undefined, { timeout: 150_000 });
    await page.waitForTimeout(300);
    assert.equal(await page.locator("#world-loading").isVisible(), false, "the loading note stayed");
    step("the note is gone when the campus is built");
    assert.equal(await page.evaluate(([x, z]) => window.__sim!.place(x!, z!, 0), [-123, -135]), true, "a teleport to the Arts drive failed after the campus was built");
    step("and a far teleport works then");
    assert.deepEqual(problems, [], `errors while loading: ${problems.join(" | ")}`);
    step("no console errors");
    await page.context().close();
  }

  // 2. What waits for the whole campus waits: the dash key does nothing until then.
  {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
    page.setDefaultTimeout(120_000);
    await page.goto(`${url}?load=progressive`);
    await page.locator("#play:enabled").click();
    await page.locator("#minimap").waitFor();
    assert.equal((await snapshot(page)).world.built, false);
    await page.keyboard.press("KeyH");
    await page.waitForTimeout(300);
    assert.equal((await snapshot(page)).dash.phase, "idle", "the dash started before the campus was built");
    step("the dash waits for the whole campus");
    await page.waitForFunction(() => window.__sim!.snapshot().world.built, undefined, { timeout: 150_000 });
    await page.keyboard.press("KeyH");
    await page.waitForTimeout(300);
    assert.notEqual((await snapshot(page)).dash.phase, "idle", "the dash would not start after the campus was built");
    step("and starts when it is built");
    await page.context().close();
  }

  // 2b. A landmark worker that dies without a sound: Play still comes, and the campus has the same triangles.
  {
    const triangles: number[] = [];
    for (const kill of [false, true]) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      await context.addInitScript((killSecond) => {
        (globalThis as { __landmarkTimeoutMs?: number }).__landmarkTimeoutMs = 3000;
        if (!killSecond) return;
        const Original = Worker;
        let made = 0;
        // The second worker of the load is ended as soon as it exists: no error event, no answer.
        (globalThis as { Worker: unknown }).Worker = class extends Original {
          constructor(...args: ConstructorParameters<typeof Worker>) {
            super(...args);
            if (++made === 2) this.terminate();
          }
        };
      }, kill);
      await context.addInitScript(() => localStorage.setItem("mcgill.display.v1", JSON.stringify({
        quality: "auto", frameCap: 60, reducedMotion: true, showFps: false, highContrast: false, lifeDensity: "auto",
      })));
      const page = await context.newPage();
      page.setDefaultTimeout(180_000);
      await page.goto(`${url}?pose=vista&load=progressive`);
      await page.locator("body[data-pose-ready]").waitFor({ state: "attached" });
      triangles.push((await snapshot(page)).triangles);
      await context.close();
    }
    assert.equal(triangles[1], triangles[0], `a killed worker changed the campus: ${triangles.join(" vs ")} triangles`);
    step(`a killed landmark worker still reaches the same campus (${triangles[0]} triangles)`);
  }

  // 3. The world ends up the same: each fixed pose, from a progressive load and from a full one.
  const meanDifference = async (page: Page, a: Buffer, b: Buffer): Promise<number> =>
    page.evaluate(async ([first, second]) => {
      const pixels = async (base64: string): Promise<Uint8ClampedArray> => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(bitmap, 0, 0);
        return ctx.getImageData(0, 0, bitmap.width, bitmap.height).data;
      };
      const [p, q] = [await pixels(first!), await pixels(second!)];
      let sum = 0;
      for (let i = 0; i < p.length; i += 4) sum += Math.abs(p[i]! - q[i]!) + Math.abs(p[i + 1]! - q[i + 1]!) + Math.abs(p[i + 2]! - q[i + 2]!);
      return sum / ((p.length / 4) * 3);
    }, [a.toString("base64"), b.toString("base64")] as const);

  const compare = await (await browser.newContext()).newPage();
  for (const pose of ["vista", "gates", "path", "mountain", "downtown"]) {
    const images: Buffer[] = [];
    for (const load of ["full", "progressive", "full"]) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
      // Clouds and falling snow move with time: held still, a difference is a difference in the campus.
      await context.addInitScript(() => localStorage.setItem("mcgill.display.v1", JSON.stringify({
        quality: "auto", frameCap: 60, reducedMotion: true, showFps: false, highContrast: false, lifeDensity: "auto",
      })));
      const page = await context.newPage();
      page.setDefaultTimeout(180_000);
      await page.goto(`${url}?pose=${pose}&load=${load}`);
      await page.locator("body[data-pose-ready]").waitFor({ state: "attached" });
      await page.waitForTimeout(600);
      images.push(await page.screenshot({ path: `artifacts/progressive-${pose}-${load}${images.length === 2 ? "-again" : ""}.png` }));
      await context.close();
    }
    const difference = await meanDifference(compare, images[0]!, images[1]!);
    const noise = await meanDifference(compare, images[0]!, images[2]!);
    assert.ok(difference < 1, `${pose}: the progressive load ends ${difference.toFixed(3)} of 255 from the full one (two full loads: ${noise.toFixed(3)})`);
    step(`${pose}: progressive and full loads end ${difference.toFixed(3)} of 255 apart (two full loads differ by ${noise.toFixed(3)})`);
  }
} finally {
  await browser.close();
  await web.close();
}
