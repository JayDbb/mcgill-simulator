/**
 * Snowballs in the built game, in headless Chrome at 1280x720 and 390x844 with the real mouse:
 * in AUTUMN with snow weather, hold to pack, release to throw, see the ball fly and puff; in autumn with clear
 * weather, read why it does not work and press "Make it snow".
 * Run `npm run build && node tests/snowball.browser.ts`. Screenshots go to artifacts/ (not committed).
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { SNOWBALL } from "../src/activities/snowball.ts";
import { SLED_SPOTS } from "../src/activities/spots.ts";

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);

const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const prompt = (page: Page): Promise<string> => page.locator("#hud-prompts").innerText();
const until = async (page: Page, what: string, test: (s: SimSnapshot) => boolean, ms = 30_000): Promise<SimSnapshot> => {
  const end = Date.now() + ms;
  for (;;) {
    const s = await snapshot(page);
    if (test(s)) return s;
    assert.ok(Date.now() < end, `timed out: ${what}`);
    await page.waitForTimeout(40);
  }
};

async function play(page: Page): Promise<void> {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(url);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  const spot = SLED_SPOTS[0]!;
  const placed = await page.evaluate(([x, z, yaw]) => window.__sim!.place(x!, z!, yaw!),
    [spot.x - Math.sin(spot.yaw) * 1.5, spot.z + Math.cos(spot.yaw) * 1.5, spot.yaw]);
  assert.ok(placed, "teleport refused");
  await page.waitForTimeout(700);
}

async function setWorld(page: Page, season: string, weather: string): Promise<void> {
  // The HUD's own selects, set as its change handlers expect (they may be folded away at this size).
  await page.evaluate(([a, b]) => {
    for (const [id, value] of [["hud-season", a], ["hud-weather", b]] as const) {
      const select = document.getElementById(id) as HTMLSelectElement;
      select.value = value!;
      select.dispatchEvent(new Event("change"));
    }
  }, [season, weather]);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(400);
}

try {
  mkdirSync("artifacts", { recursive: true });
  for (const [width, height] of [[1280, 720], [390, 844]] as const) {
    const tag = `${width}x${height}`;
    const shot = (name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/snowball-${tag}-${name}.png` });
    const context = await browser.newContext({ viewport: { width, height }, locale: "en-CA" });
    const page = await context.newPage();
    await play(page);

    // Autumn, snow weather: hold to pack, release to throw.
    await setWorld(page, "autumn", "snow");
    const centre = { x: width / 2, y: height / 2 };
    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
    await until(page, "packing", (s) => s.activity.snow.hand === "packing");
    // Caught while growing, before the full pack.
    const growing = await until(page, "growing", (s) => s.activity.snow.hand === "packing" && s.activity.snow.packed > 0.15);
    assert.ok(growing.activity.snow.packed < SNOWBALL.packSeconds, "the ball grows while held");
    await shot("1-packing");
    await until(page, "full pack", (s) => s.activity.snow.hand === "ready");
    await page.mouse.up();
    await until(page, "in flight", (s) => s.activity.snow.balls.length > 0 || s.activity.snow.puffs.length > 0);
    await shot("2-flight");
    await until(page, "puff", (s) => s.activity.snow.puffs.length > 0);
    await page.waitForTimeout(100);
    await shot("3-puff");
    step(`${tag}: autumn with snow weather, held to pack, released to throw, burst in a puff`);

    // A click throws a small ball at once.
    await page.waitForTimeout(900);
    await page.mouse.down();
    await page.mouse.up();
    const small = await until(page, "click ball", (s) => s.activity.snow.balls.length > 0 || s.activity.snow.puffs.length > 0);
    assert.ok(small.activity.snow.hand !== "ready", "a click throws what it has packed");
    step(`${tag}: a click throws a small ball at once`);

    // Autumn, clear weather: the reason, and Make it snow.
    await setWorld(page, "autumn", "clear");
    await until(page, "dry", (s) => s.activity.snow.hand === "empty");
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(300);
    assert.match(await prompt(page), /No snow here: snowballs need winter or snow weather/);
    await shot("4-reason");
    assert.equal((await snapshot(page)).activity.snow.hand, "empty");
    await page.keyboard.press("KeyZ");
    const entry = page.locator('#features-list [data-feature="make-snow"]');
    await entry.waitFor();
    assert.match(await entry.innerText(), /Make it snow[\s\S]*No snow here/);
    await shot("5-menu");
    await entry.click();
    const made = await snapshot(page);
    assert.equal(made.weather, "snow");
    assert.equal(made.season, "winter");
    await page.mouse.down();
    await page.waitForTimeout(800);
    await page.mouse.up();
    await until(page, "thrown after Make it snow", (s) => s.activity.snow.balls.length > 0 || s.activity.snow.puffs.length > 0);
    step(`${tag}: reason shown with clear weather; Make it snow sets snow and winter and the ball flies`);
    await context.close();
  }
  assert.deepEqual(problems, [], `page errors:\n${problems.join("\n")}`);
} finally {
  await browser.close();
  await web.close();
}
