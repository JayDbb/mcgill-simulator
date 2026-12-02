/**
 * Screenshots at the fixed review poses, from the production build.
 * Usage: npm run build && node tools/shots.ts [outDir] [query, e.g. look=gray]
 * SHOTS_POSES=g,h,a takes other poses (REVIEW_POSES names) instead of the five fixed ones.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { POSES } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/poses";
const extra = process.argv[3] ? `&${process.argv[3]}` : "";
const [width, height] = (process.env.SHOTS_SIZE ?? "1280x720").split("x").map(Number) as [number, number];
const port = Number(process.env.SHOTS_PORT ?? 4330);
const server = await preview({ preview: { port, strictPort: false }, logLevel: "warn" });
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
const problems: string[] = [];
try {
  mkdirSync(out, { recursive: true });
  const names = process.env.SHOTS_POSES ? process.env.SHOTS_POSES.split(",") : Object.keys(POSES);
  for (const name of names) {
    const page = await browser.newPage({ viewport: { width, height } });
    // SHOTS_QUALITY=low|medium|high fixes the quality level instead of Auto.
    if (process.env.SHOTS_QUALITY) {
      await page.addInitScript((quality) => localStorage.setItem("mcgill.display.v1", JSON.stringify({ quality, frameCap: 0, reducedMotion: true, showFps: false, highContrast: false, lifeDensity: "auto" })), process.env.SHOTS_QUALITY);
    }
    page.on("pageerror", (error) => problems.push(`${name}: ${error.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(`${name}: ${m.text()}`);
    });
    await page.goto(`${server.resolvedUrls!.local[0]}?pose=${name}${extra}`);
    await page.locator("body[data-pose-ready]").waitFor({ timeout: 90_000 });
    await page.waitForTimeout(1500);
    await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
    if (name === "vista") {
      const gpu = await page.evaluate(() => {
        const gl = document.createElement("canvas").getContext("webgl2")!;
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "unknown";
      });
      console.log(`renderer: ${gpu}`);
    }
    await page.screenshot({ path: `${out}/${name}.png` });
    await page.close();
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
