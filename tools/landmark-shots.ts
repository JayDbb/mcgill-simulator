/**
 * The landmark recognition set: screenshots from the production build with no HUD or names,
 * for blind review. Usage: npm run build && node tools/landmark-shots.ts [outDir] [query]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { REVIEW_POSES as POSES } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/recognition";
const extra = process.argv[3] ? `&${process.argv[3]}` : "";
const port = Number(process.env.SHOTS_PORT ?? 4330);
const server = await preview({ preview: { port, strictPort: false }, logLevel: "warn" });
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
const problems: string[] = [];
try {
  mkdirSync(out, { recursive: true });
  for (const name of Object.keys(POSES)) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on("pageerror", (error) => problems.push(`${name}: ${error.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") problems.push(`${name}: ${m.text()}`);
    });
    await page.goto(`${server.resolvedUrls!.local[0]}?pose=${name}${extra}`);
    await page.locator("body[data-pose-ready]").waitFor({ timeout: 90_000 });
    await page.waitForTimeout(1500);
    await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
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
