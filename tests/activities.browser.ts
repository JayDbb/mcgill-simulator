/**
 * The winter activities in the built game, in headless Chrome with real key and touch input.
 * Run `npm run build && node tests/activities.browser.ts`. Screenshots go to artifacts/ (not committed).
 * `__sim.place` (the map's own teleport) is used only to get to a spot.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { SLED_SPOTS } from "../src/activities/spots.ts";

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);

const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const prompt = (page: Page): Promise<string> => page.locator("#hud-prompts").innerText();
const shot = (page: Page, name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/activities-${name}.png` });
const until = async (page: Page, what: string, test: (s: SimSnapshot) => boolean, ms = 60_000): Promise<SimSnapshot> => {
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
}

async function drag(page: Page, dx: number, dy: number): Promise<void> {
  await page.mouse.move(640, 300);
  await page.mouse.down();
  await page.mouse.move(640 + dx, 300 + dy, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(400);
}

/** Stands the walker a little uphill of a spot, looking down the run. */
async function goTo(page: Page, index: number): Promise<void> {
  const spot = SLED_SPOTS[index]!;
  const placed = await page.evaluate(([x, z, yaw]) => window.__sim!.place(x!, z!, yaw!),
    [spot.x - Math.sin(spot.yaw) * 1.5, spot.z + Math.cos(spot.yaw) * 1.5, spot.yaw]);
  assert.ok(placed, `${spot.id}: teleport refused`);
  await page.waitForTimeout(700);
}

try {
  mkdirSync("artifacts", { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "en-CA" });
  await play(page);

  for (const [i, spot] of SLED_SPOTS.entries()) {
    await goTo(page, i);
    assert.match(await prompt(page), /L · sit on the sled\s+Game spot only: not permission to sled here/);
    const before = await snapshot(page);
    await shot(page, `${spot.id}-1-spot`);
    await page.keyboard.press("KeyL");
    await until(page, "seated", (s) => s.activity.sled !== null);
    await page.waitForTimeout(500);
    await shot(page, `${spot.id}-2-seated`);
    if (i === 0) {
      // A drag turns the camera for a side view of the rider.
      await drag(page, 330, 0);
      await shot(page, "rider-side");
      await drag(page, -330, 0);
    }
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(1200);
    await page.keyboard.up("KeyW");
    const moving = await until(page, "sliding", (s) => (s.activity.sled?.speed ?? 0) > 3.5);
    await shot(page, `${spot.id}-3-sliding`);
    const sliding = await snapshot(page);
    console.log(`     draw calls: ${before.drawCalls} standing, ${sliding.drawCalls} sliding`);
    const end = await until(page, "run out", (s) => s.activity.sled !== null && s.activity.sled.held);
    assert.ok(end.activity.sled!.distance > 35, `ran only ${end.activity.sled!.distance} m`);
    assert.ok(end.position.y < moving.position.y + 0.1);
    await page.waitForTimeout(500);
    assert.match(await prompt(page), /Run \d+ m · top \d+ km\/h/);
    await shot(page, `${spot.id}-4-stopped`);
    await page.keyboard.press("KeyL");
    await until(page, "stood up", (s) => s.activity.sled === null);
    const stood = await snapshot(page);
    await page.keyboard.down("KeyW");
    await until(page, "walks away", (s) => Math.hypot(s.position.x - stood.position.x, s.position.z - stood.position.z) > 1.5, 8000);
    await page.keyboard.up("KeyW");
    step(`${spot.id}: ran ${end.activity.sled!.distance.toFixed(0)} m, top ${(end.activity.sled!.topSpeed * 3.6).toFixed(0)} km/h, stood up and walked`);
  }

  // Steering, braking, and getting off while fast.
  await goTo(page, 0);
  await page.keyboard.press("KeyL");
  await page.keyboard.down("KeyW");
  const heading = (await until(page, "under way", (s) => (s.activity.sled?.speed ?? 0) > 3)).activity.sled!.yaw;
  await page.keyboard.up("KeyW");
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(600);
  await page.keyboard.up("KeyD");
  const turned = await snapshot(page);
  assert.ok(turned.activity.sled!.yaw > heading + 0.3, "D steers right");
  await page.keyboard.press("KeyL");
  await until(page, "braked and stood", (s) => s.activity.sled === null, 15_000);
  step("D steers; L at speed brakes to a stop and stands up");

  // Snowballs.
  await goTo(page, 0);
  await page.keyboard.press("KeyJ");
  await until(page, "ready", (s) => s.activity.snow.hand === "ready");
  await page.waitForTimeout(150);
  assert.match(await prompt(page), /J · throw/);
  await shot(page, "snow-1-ready");
  await page.keyboard.press("KeyJ");
  await until(page, "in flight", (s) => (s.activity.snow.balls[0]?.age ?? 0) > 0.2);
  await shot(page, "snow-2-flight");
  const hit = await until(page, "puff", (s) => s.activity.snow.puffs.length > 0);
  await page.waitForTimeout(100);
  await shot(page, "snow-3-puff");
  // Looking down lobs it short.
  await page.waitForTimeout(900);
  await drag(page, 0, 160);
  await page.keyboard.press("KeyJ");
  await until(page, "packed again", (s) => s.activity.snow.hand === "ready");
  await page.keyboard.press("KeyJ");
  const near = await until(page, "near puff", (s) => s.activity.snow.puffs.some((p) => p.age > 0.08));
  await shot(page, "snow-4-near-puff");
  assert.ok(Math.hypot(near.activity.snow.puffs[0]!.position.x - near.position.x, near.activity.snow.puffs[0]!.position.z - near.position.z) < 12);
  step(`snowball burst ${Math.hypot(hit.activity.snow.puffs[0]!.position.x - hit.position.x, hit.activity.snow.puffs[0]!.position.z - hit.position.z).toFixed(1)} m away`);

  await page.keyboard.press("KeyM");
  await page.locator("#full-map-canvas").waitFor();
  await page.waitForTimeout(500);
  await shot(page, "map");
  await page.keyboard.press("Escape");

  await page.selectOption("#language", "fr");
  await goTo(page, 0);
  assert.match(await prompt(page), /s’asseoir sur la luge/);
  await shot(page, "french");
  await page.selectOption("#language", "en");

  await page.selectOption("#hud-season", "summer");
  await page.locator("#view").focus();
  await goTo(page, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("KeyL");
  await page.keyboard.press("KeyJ");
  await page.waitForTimeout(900);
  const summer = await snapshot(page);
  assert.equal(summer.activity.sled, null);
  assert.equal(summer.activity.snow.hand, "empty");
  assert.doesNotMatch(await prompt(page).catch(() => ""), /sled/i);
  await shot(page, "summer");
  step("map, French and summer");
  await page.selectOption("#hud-season", "winter");
  await page.close();

  const phone = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const touch = await phone.newPage();
  await play(touch);
  await goTo(touch, 0);
  await touch.locator(".touch-sled").waitFor();
  await shot(touch, "touch-spot");
  await touch.locator(".touch-snow").tap();
  await until(touch, "packed by touch", (s) => s.activity.snow.hand === "ready");
  await touch.locator(".touch-snow").tap();
  await until(touch, "thrown by touch", (s) => s.activity.snow.balls.length + s.activity.snow.puffs.length > 0);
  await touch.locator(".touch-sled").tap();
  await until(touch, "seated by touch", (s) => s.activity.sled !== null);
  await shot(touch, "touch-sled");
  await touch.locator(".touch-sled").tap();
  await until(touch, "stood by touch", (s) => s.activity.sled === null);
  step("touch buttons sit, stand, pack and throw");
  await phone.close();

  assert.deepEqual(problems, []);
  step("no page or console errors");
} finally {
  await browser.close();
  await web.close();
}
