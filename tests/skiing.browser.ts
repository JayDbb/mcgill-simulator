/**
 * Skiing in the built game, in headless Chrome with real key and touch input, at 1280x720 and 390x844:
 * teleport to a ski spot, put the skis on, ski down, fall once, get up on your feet, take the skis off;
 * then a cross-country push along the flat. Run `npm run build && node tests/skiing.browser.ts`.
 * Screenshots go to artifacts/ (not committed). `__sim.place` (the map's own teleport) is used only to
 * get to a spot.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type Browser, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { SKI_SPOTS, type SkiSpot } from "../src/activities/skiSpots.ts";

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser: Browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);
const spotOf = (id: SkiSpot["id"]): SkiSpot => SKI_SPOTS.find((s) => s.id === id)!;

const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const prompt = (page: Page): Promise<string> => page.locator("#hud-prompts").innerText();
const until = async (page: Page, what: string, test: (s: SimSnapshot) => boolean, ms = 90_000): Promise<SimSnapshot> => {
  const end = Date.now() + ms;
  for (;;) {
    const s = await snapshot(page);
    if (test(s)) return s;
    assert.ok(Date.now() < end, `timed out: ${what}: ${JSON.stringify(s.activity.ski)} ${s.position.x},${s.position.z}`);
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

/** Stands the walker a little uphill of a spot, looking down the run. */
async function goTo(page: Page, spot: SkiSpot): Promise<void> {
  const placed = await page.evaluate(([x, z, yaw]) => window.__sim!.place(x!, z!, yaw!),
    [spot.x - Math.sin(spot.yaw) * 1.5, spot.z + Math.cos(spot.yaw) * 1.5, spot.yaw]);
  assert.ok(placed, `${spot.id}: teleport refused`);
  await page.waitForTimeout(700);
}

async function session(width: number, height: number, touch: boolean): Promise<void> {
  const tag = `${width}x${height}`;
  const shot = (page: Page, name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/skiing-${tag}-${name}.png` });
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: "en-CA" });
  const page = await context.newPage();
  await play(page);
  const toggle = async (): Promise<void> => {
    // Entry and exit by the touch button on a phone, by the context action (F) on a keyboard.
    // A tapped button keeps focus, and keys are ignored while a button has it, so the test lets go of it.
    if (touch) {
      await page.locator(".touch-ski").tap();
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    }
    else await page.keyboard.press("KeyF");
  };

  // Downhill: the mountain run, with a fall at the bottom of a steered line.
  const mountain = spotOf("mountain");
  await goTo(page, mountain);
  assert.match(await prompt(page), /put on the skis\s+Game spot only: not permission to ski here/);
  if (touch) await page.locator(".touch-ski").waitFor({ state: "visible" });
  await shot(page, "1-spot");
  const standing = await snapshot(page);
  await toggle();
  await until(page, "skis on", (s) => s.activity.ski !== null);
  await page.waitForTimeout(500);
  await shot(page, "2-ready");
  assert.equal((await snapshot(page)).avatar.clip, "idle", "the skis go over the idle clip");
  assert.match(await prompt(page), /steer|push off/);
  await page.keyboard.down("KeyW");
  const moving = await until(page, "under way", (s) => (s.activity.ski?.speed ?? 0) > 5);
  await shot(page, "3-tuck");
  console.log(`     draw calls: ${standing.drawCalls} standing, ${moving.drawCalls} skiing`);
  // Turn left until the heading is half a radian round (the frame rate decides how long that takes), then straight on into the trees below.
  await page.keyboard.down("KeyA");
  const turned = await until(page, "turned left", (s) => s.activity.ski !== null && s.activity.ski.yaw <= mountain.yaw - 0.5, 20_000);
  await page.keyboard.up("KeyA");
  assert.ok(turned.activity.ski!.yaw < mountain.yaw - 0.3, "A steers left");
  const fell = await until(page, "fall", (s) => s.activity.ski !== null && s.activity.ski.fallen > 0);
  assert.equal(fell.activity.ski!.falls, 1);
  assert.equal(fell.activity.ski!.speed, 0);
  await page.waitForTimeout(250);
  const sawFallPrompt = /You fell/.test(await prompt(page));
  await shot(page, "4-fallen");
  assert.ok(sawFallPrompt, "the prompt says so");
  const up = await until(page, "up again", (s) => s.activity.ski !== null && s.activity.ski.fallen === 0 && s.activity.ski.falls >= 1, 20_000);
  await page.keyboard.up("KeyW");
  assert.equal(up.activity.ski!.falls, 1, "fell exactly once");
  await page.waitForTimeout(600);
  await shot(page, "5-recovered");
  // Recovered and free: it is facing away from what it hit, poles along with forward held, skis off again and brakes to a stop.
  await page.keyboard.down("KeyW");
  const again = await until(page, "skiing again", (s) => (s.activity.ski?.speed ?? 0) > 1.5, 20_000);
  assert.ok(again.activity.ski!.distance > up.activity.ski!.distance, "moved on after the fall");
  await page.keyboard.up("KeyW");
  await page.keyboard.down("KeyS");
  await until(page, "braked to a stop", (s) => (s.activity.ski?.speed ?? 1) === 0, 30_000);
  await page.keyboard.up("KeyS");
  await shot(page, "6-stopped");
  await toggle();
  await until(page, "skis off", (s) => s.activity.ski === null, 20_000);
  const stood = await snapshot(page);
  await page.keyboard.down("KeyW");
  await until(page, "walks away", (s) => Math.hypot(s.position.x - stood.position.x, s.position.z - stood.position.z) > 1.5, 8000);
  await page.keyboard.up("KeyW");
  step(`${tag}: skied the mountain run, fell once, got up, braked, took the skis off and walked`);

  // Cross-country: pole pushes on the flat, tapped in a steady beat.
  const loop = spotOf("fieldLoop");
  await goTo(page, loop);
  assert.match(await prompt(page), /put on the skis/);
  await toggle();
  await until(page, "xc skis on", (s) => s.activity.ski?.mode === "crossCountry");
  await page.waitForTimeout(400);
  assert.match(await prompt(page), /steady beat/);
  const sides = new Set<number>();
  for (let i = 0; i < 7; i++) {
    await page.keyboard.press("Space");
    sides.add((await snapshot(page)).activity.ski!.poleSide);
    await page.waitForTimeout(850);
  }
  const glide = await snapshot(page);
  assert.ok(glide.activity.ski!.pushes >= 5, `pushes ${glide.activity.ski!.pushes}`);
  assert.ok(glide.activity.ski!.distance > 8, `glided ${glide.activity.ski!.distance} m`);
  assert.equal(sides.size, 2, "the poles alternate");
  await shot(page, "7-cross-country");
  await toggle();
  await until(page, "xc skis off", (s) => s.activity.ski === null, 30_000);
  step(`${tag}: cross-country, ${glide.activity.ski!.pushes} pushes, ${glide.activity.ski!.distance.toFixed(0)} m`);

  // The map marks the spots, and French reads.
  await page.keyboard.press("KeyM");
  await page.locator("#full-map-canvas").waitFor();
  await page.waitForTimeout(500);
  await shot(page, "8-map");
  await page.keyboard.press("Escape");
  await page.selectOption("#language", "fr");
  await goTo(page, loop);
  assert.match(await prompt(page), /chausser les skis/);
  await shot(page, "9-french");
  await page.selectOption("#language", "en");
  await context.close();
  step(`${tag}: map and French`);
}

try {
  mkdirSync("artifacts", { recursive: true });
  await session(1280, 720, false);
  await session(390, 844, true);
  assert.deepEqual(problems.filter((p) => !/GPU stall|ReadPixels/.test(p)), [], "no page errors or console errors");
  step("no page errors");
} finally {
  await browser.close();
  await web.close();
}
