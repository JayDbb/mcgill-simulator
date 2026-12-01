/** UX-201.4. Run `npm run build && node tests/ui-quality-poses.browser.ts`. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import { POSES } from "../src/render/poses.ts";

const output = "artifacts/quality-poses";
const viewport = { width: 1280, height: 720 };
const deviceScaleFactor = 2;
const profiles = { low: 1, medium: 1.5, high: 2 } as const;

async function goToPose(page: Page, url: string, pose: string, pixel = "on"): Promise<void> {
  await page.goto(new URL(`?pose=${pose}&pixel=${pixel}`, url).href);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 90_000 });
  await page.addStyleTag({ content: "#credits { display: none }" });
}

async function colorCount(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const colors = new Set<number>();
    for (let y = 8; y < canvas.height; y += 16) {
      for (let x = 8; x < canvas.width; x += 16) {
        const i = (y * canvas.width + x) * 4;
        colors.add((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!);
      }
    }
    return colors.size;
  }, png.toString("base64"));
}

await mkdir(output, { recursive: true });
const server = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
try {
  const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
  try {
    const url = server.resolvedUrls!.local[0]!;
    for (const [quality, ratio] of Object.entries(profiles)) {
      const context = await browser.newContext({ viewport, deviceScaleFactor, reducedMotion: "reduce" });
      try {
        await context.addInitScript((preset) => {
          localStorage.setItem("mcgill.display.v1", JSON.stringify({ quality: preset, reducedMotion: true }));
        }, quality);
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(message.text());
        });
        const hashes = new Set<string>();
        for (const pose of Object.keys(POSES)) {
          await goToPose(page, url, pose);
          assert.equal(await page.locator("#quality").inputValue(), quality);
          const png = await page.screenshot({ scale: "css", path: `${output}/${quality}-${pose}.png` });
          assert.equal(png.readUInt32BE(16), viewport.width);
          assert.equal(png.readUInt32BE(20), viewport.height);
          assert.ok(await colorCount(page, png) >= 32, `${quality}/${pose}: screenshot is blank or nearly flat`);
          const hash = createHash("sha256").update(png).digest("hex");
          assert.ok(!hashes.has(hash), `${quality}/${pose}: identical to another fixed pose`);
          hashes.add(hash);
          console.log(`Captured and checked ${quality}/${pose}`);
        }
        // The pixel look intentionally uses one internal resolution. Turning it off lets the
        // test verify the actual quality profile rather than only the persisted select value.
        await goToPose(page, url, "vista", "off");
        const size = await page.locator("canvas#view").evaluate((canvas: HTMLCanvasElement) => [canvas.width, canvas.height]);
        assert.deepEqual(size, [viewport.width * ratio, viewport.height * ratio], `${quality}: drawing-buffer size`);
        assert.deepEqual(errors, [], `${quality}: browser errors`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
