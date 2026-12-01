/** The title scene survives a resize or a lost context while loading. Run `npm run build && node tests/ui-loading-redraw.browser.ts` in Chrome. */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";

/** How many colours the sky above the title holds. A cleared canvas shows only the page's one. */
async function skyColours(page: Page): Promise<number> {
  const shot = await page.screenshot({ clip: { x: 0, y: 0, width: 800, height: 300 } });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    return new Set(new Uint32Array(ctx.getImageData(0, 0, image.width, image.height).data.buffer)).size;
  }, shot.toString("base64"));
}

const disturbances: [string, (page: Page) => Promise<unknown>][] = [
  ["a resize", (page) => page.setViewportSize({ width: 1100, height: 700 })],
  ["a restored context", (page) => page.evaluate(async () => {
    const canvas = document.getElementById("view") as HTMLCanvasElement;
    const loss = canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    loss.loseContext();
    await new Promise((resolve) => setTimeout(resolve, 100));
    loss.restoreContext();
  })],
];

const server = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
try {
  const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    for (const [name, disturb] of disturbances) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      // Stretches only the pauses between loading stages, so the page is caught while still loading.
      await page.addInitScript(() => {
        const real = window.setTimeout.bind(window);
        window.setTimeout = ((fn: TimerHandler, ms?: number) => {
          const loaded = Number(document.getElementById("title-progress")?.getAttribute("aria-valuenow"));
          return real(fn, (ms === 0 || ms === 250) && loaded >= 65 ? 3000 : ms);
        }) as typeof window.setTimeout;
      });
      await page.goto(server.resolvedUrls!.local[0]!);
      await page.waitForFunction(() => Number(document.getElementById("title-progress")?.getAttribute("aria-valuenow")) >= 70,
        undefined, { polling: "raf", timeout: 120_000 });
      const before = await skyColours(page);
      await disturb(page);
      await page.waitForTimeout(1000);
      const after = await skyColours(page);
      assert.ok(await page.locator("#play").isDisabled(), "still loading when measured");
      assert.ok(before > 1, `the title scene is drawn while loading (${before} colours)`);
      assert.ok(after > 1, `the title scene is drawn again after ${name} (${after} colours)`);
      console.log(`${name}: ${before} colours before, ${after} after`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
