/**
 * Offline-first probe: loads the production build in headless Chrome, plays for a few seconds,
 * and fails if any request leaves the local preview origin. Run `npm run build` first.
 * Headless on a software GL path only, never a visible window.
 */
import { chromium } from "playwright-core";
import { preview } from "vite";

const server = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = server.resolvedUrls?.local[0];
if (!url) throw new Error("preview server has no URL");
const origin = new URL(url).origin;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const seen: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("request", (r) => seen.push(r.url()));
  await page.goto(url);
  await page.locator("#play").waitFor({ state: "visible", timeout: 90_000 });
  await page.waitForFunction(() => !(document.querySelector("#play") as HTMLButtonElement).disabled, null, { timeout: 90_000 });
  await page.locator("#play").click();
  await page.waitForTimeout(1500);
  for (const key of ["KeyW", "KeyD"]) {
    await page.keyboard.down(key);
    await page.waitForTimeout(1500);
    await page.keyboard.up(key);
  }
  await page.keyboard.press("KeyM");
  await page.waitForTimeout(800);
  await page.keyboard.press("KeyM");
  await page.waitForTimeout(1500);
  const fonts = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family} ${f.weight}`));
  const local = seen.filter((u) => u.startsWith(origin) || u.startsWith("data:") || u.startsWith("blob:"));
  const foreign = seen.filter((u) => !local.includes(u));
  console.log(`requests: ${seen.length} total, ${local.length} local, ${foreign.length} third-party`);
  console.log(`fonts loaded: ${fonts.join(", ") || "none"}`);
  for (const u of seen.filter((u) => /fonts\//.test(u))) console.log(`  ${u}`);
  for (const u of foreign) console.log(`THIRD-PARTY ${u}`);
  if (foreign.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
