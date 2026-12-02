/**
 * The quick menu and the context action in the built game (FEAT-220), in headless Chrome with real key,
 * mouse and touch input at 1280x720 and 390x844. Run `npm run build && node tests/features-menu.browser.ts`.
 * `__sim.place` (the map's own teleport) is used only to get to a sled spot. Screenshots go to artifacts/.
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
const visible = (page: Page, selector: string): Promise<boolean> =>
  page.evaluate((s) => { const el = document.querySelector<HTMLElement>(s); return !!el && !el.hidden && el.getClientRects().length > 0; }, selector);
const until = async (page: Page, what: string, test: () => Promise<boolean>, ms = 30_000): Promise<void> => {
  const end = Date.now() + ms;
  while (!(await test())) {
    assert.ok(Date.now() < end, `timed out: ${what}`);
    await page.waitForTimeout(40);
  }
};
const items = (page: Page): Promise<string[]> => page.locator(".features-item").evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.feature!));
const focusInMenu = (page: Page): Promise<boolean> => page.evaluate(() => !!document.activeElement?.closest("#features-menu"));

async function play(page: Page, touch: boolean): Promise<void> {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(url);
  const play = page.locator("#play:enabled");
  if (touch) await play.tap({ timeout: 180_000 });
  else await play.click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

/** Stands the walker a little uphill of a sled spot, looking down the run (winter is the default season). */
async function goToSpot(page: Page): Promise<void> {
  const spot = SLED_SPOTS[0]!;
  const placed = await page.evaluate(([x, z, yaw]) => window.__sim!.place(x!, z!, yaw!),
    [spot.x - Math.sin(spot.yaw) * 1.5, spot.z + Math.cos(spot.yaw) * 1.5, spot.yaw]);
  assert.ok(placed, "teleport to the sled spot was refused");
  await page.waitForTimeout(700);
}

/** Escape must give control back: the menu is gone, Settings did not open, and the walker moves. */
async function controlReturned(page: Page): Promise<void> {
  assert.equal(await visible(page, "#features-menu"), false, "the menu is closed");
  assert.equal(await visible(page, "#settings"), false, "Escape did not open Settings");
  const before = (await snapshot(page)).position;
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(700);
  await page.keyboard.up("KeyW");
  const after = (await snapshot(page)).position;
  assert.ok(Math.hypot(after.x - before.x, after.z - before.z) > 0.5, "the walker moves again");
}

async function desktop(): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "en-CA" });
  await play(page, false);
  await goToSpot(page);

  // The key opens it; it lists what works here, with keys; focus is inside; arrows move it.
  await page.keyboard.press("KeyZ");
  await page.locator("#features-menu").waitFor({ state: "visible" });
  const listed = await items(page);
  assert.ok(listed.includes("sled") && listed.includes("whereis") && listed.includes("snowball"), `listed: ${listed}`);
  assert.equal(await page.locator('[data-feature="sled"] kbd').innerText(), "L");
  assert.equal(await page.locator('[data-feature="whereis"] kbd').innerText(), "I");
  assert.ok(await focusInMenu(page), "focus is in the menu");
  assert.equal(await page.getAttribute("#features-dialog", "role"), "dialog");
  const first = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.feature);
  await page.keyboard.press("ArrowDown");
  const second = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.feature);
  assert.notEqual(first, second, "ArrowDown moves focus");
  await page.screenshot({ path: "artifacts/features-menu-desktop.png" });
  // The game does not move while it is open.
  const held = (await snapshot(page)).position;
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(400);
  await page.keyboard.up("KeyD");
  const still = (await snapshot(page)).position;
  assert.ok(Math.hypot(still.x - held.x, still.z - held.z) < 0.05, "no movement while the menu is open");
  await page.keyboard.press("Escape");
  await controlReturned(page);
  step("desktop: Z opens the list with keys, arrows move focus, Escape returns control");

  // The menu key closes it too; the Menu button and the mouse start the sled.
  await page.keyboard.press("KeyZ");
  await page.locator("#features-menu").waitFor({ state: "visible" });
  await page.keyboard.press("KeyZ");
  await until(page, "menu closed by its key", async () => !(await visible(page, "#features-menu")));
  await page.locator("#features-open").click();
  await page.locator('[data-feature="sled"]').click();
  await until(page, "seated", async () => (await snapshot(page)).activity.sled !== null);
  assert.equal(await visible(page, "#features-menu"), false);
  step("desktop: the Menu button and a click start the sled");

  // The context action (E) stands up from the sled, the same as L would.
  await page.keyboard.press("KeyE");
  await until(page, "stood up", async () => (await snapshot(page)).activity.sled === null);
  step("desktop: the context key (E) stands up from the sled");
  await goToSpot(page);
  await page.keyboard.press("KeyE");
  await until(page, "seated by E", async () => (await snapshot(page)).activity.sled !== null);
  await page.keyboard.press("KeyL");
  await until(page, "stood up by L", async () => (await snapshot(page)).activity.sled === null);
  step("desktop: E sits on the sled at a spot; L still works");

  // Where on campus, from the menu by keyboard; Escape closes its dialog and control returns.
  await page.keyboard.press("KeyZ");
  await page.locator('[data-feature="whereis"]').focus();
  await page.keyboard.press("Enter");
  await page.locator("#whereis-start").waitFor({ state: "visible" });
  assert.equal(await visible(page, "#features-menu"), false);
  assert.ok(await page.evaluate(() => !!document.activeElement?.closest("#whereis-backdrop")), "focus moved into the game dialog");
  await page.keyboard.press("Escape");
  await until(page, "game dialog closed", async () => !(await visible(page, "#whereis-backdrop")));
  await controlReturned(page);
  step("desktop: where-is starts from the menu by keyboard; Escape returns control");

  // The panels are in the menu too: the passport, search, share and photo mode.
  await page.keyboard.press("KeyZ");
  const all = await items(page);
  for (const id of ["wayfinding", "passport", "share", "photo", "whereis"]) assert.ok(all.includes(id), `${id} is listed: ${all}`);
  await page.locator('[data-feature="passport"]').click();
  await page.locator("#passport-panel").waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  await until(page, "passport closed", async () => !(await visible(page, "#passport-panel")));
  await page.keyboard.press("KeyZ");
  await page.locator('[data-feature="photo"]').click();
  await until(page, "photo mode", async () => (await snapshot(page)).photo);
  await page.keyboard.press("Escape");
  await until(page, "photo closed", async () => !(await snapshot(page)).photo);
  await controlReturned(page);
  step("desktop: passport and photo mode start from the menu and Escape returns control");

  // A direct key still opens the game, and the menu lists it as running.
  await page.keyboard.press("KeyI");
  await page.locator("#whereis-start").waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  await until(page, "closed again", async () => !(await visible(page, "#whereis-backdrop")));
  step("desktop: the direct key I still opens the game");
  await page.close();
}

/** No click first: keys work straight after Enter Campus and after Resume, with focus left wherever the click put it. */
async function noClickFirst(): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "en-CA" });
  page.setDefaultTimeout(60_000);
  await page.goto(url);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  await page.keyboard.press("KeyZ");
  await page.locator("#features-menu").waitFor({ state: "visible", timeout: 5000 });
  step("desktop: Z opens the quick menu right after Enter Campus, with no other input");
  await page.keyboard.press("Escape");
  await until(page, "menu closed", async () => !(await visible(page, "#features-menu")));
  await page.waitForTimeout(500);
  assert.equal(await visible(page, "#settings"), false, "Escape closed the menu without opening Settings");
  await page.locator("#settings-open").click();
  await page.locator("#settings-resume").click();
  await until(page, "settings closed", async () => !(await visible(page, "#settings")));
  await page.keyboard.press("KeyJ");
  await until(page, "snowball started by J after Resume", async () => (await snapshot(page)).activity.snow.hand !== "empty", 5000);
  step("desktop: J starts a snowball right after Resume, with no click on the canvas");
  await page.close();
}

async function phone(): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await play(page, true);
  await page.waitForFunction(() => document.body.classList.contains("touch-hud"), null, { timeout: 30_000 });
  await goToSpot(page);
  await page.locator(".touch-menu").tap();
  await page.locator("#features-menu").waitFor({ state: "visible" });
  const listed = await items(page);
  assert.ok(listed.includes("sled") && listed.includes("whereis"), `listed: ${listed}`);
  for (const id of ["#features-dialog", '[data-feature="sled"]', '[data-feature="whereis"]', "#features-close"]) {
    const box = await page.locator(id).boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 844, `${id} fits the phone screen`);
    if (id !== "#features-dialog") assert.ok(box.height >= 40, `${id} is a big enough target (${box.height})`);
  }
  await page.screenshot({ path: "artifacts/features-menu-phone.png" });
  await page.locator('[data-feature="sled"]').tap();
  await until(page, "seated by touch", async () => (await snapshot(page)).activity.sled !== null);
  step("phone: the Menu button lists the features and a tap starts the sled");
  await page.locator(".touch-sled").tap();
  await until(page, "stood up by touch", async () => (await snapshot(page)).activity.sled === null);
  step("phone: the sled's own touch button still works");

  await page.locator(".touch-menu").tap();
  await page.locator('[data-feature="whereis"]').tap();
  await page.locator("#whereis-start").waitFor({ state: "visible" });
  await page.locator("#whereis-close").tap();
  await until(page, "dialog closed", async () => !(await visible(page, "#whereis-backdrop")));
  await page.locator(".touch-menu").tap();
  await page.locator("#features-close").tap();
  await until(page, "menu closed by its button", async () => !(await visible(page, "#features-menu")));
  step("phone: where-is starts from the menu by touch; the close button leaves it");
  await context.close();
}

try {
  mkdirSync("artifacts", { recursive: true });
  await desktop();
  await noClickFirst();
  await phone();
  assert.deepEqual(problems.filter((p) => !/GPU stall|ReadPixels/.test(p)), []);
  console.log("features menu browser check passed");
} finally {
  await browser.close();
  await web.close();
}
