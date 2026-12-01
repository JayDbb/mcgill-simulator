/**
 * The Campus passport in the built game, in headless Chrome with real key and touch input.
 * Run `npm run build && node tests/passport.browser.ts`. Screenshots go to artifacts/ (not committed).
 * `__sim.place` (the map's own teleport) is used only to get to a spot; it does not mark anything visited.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type BrowserContext, type Page } from "playwright-core";
import { preview } from "vite";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { distanceToPlace } from "../src/ui/wayfinding/navigation.ts";
import type { Place } from "../src/ui/wayfinding/places.ts";
import { campusPlaces } from "../src/ui/passport/campus.ts";
import { heroIds } from "../src/ui/passport/heroes.ts";
import { STORAGE_KEY } from "../src/ui/passport/store.ts";
import { loadRealWorld } from "./helpers.ts";

const world = await loadRealWorld();
const places = campusPlaces(world, heroIds());
const total = places.length;
const near = (kind: Place["kind"], lo: number, hi: number): Place[] =>
  places
    .filter((p) => p.kind === kind)
    .map((p) => ({ p, d: Math.hypot(p.x - PLAY_SPAWN.x, p.z - PLAY_SPAWN.z) }))
    .filter(({ d }) => d > lo && d < hi)
    .sort((a, b) => a.d - b.d)
    .map(({ p }) => p);
const target = near("building", 60, 300)[0]!;
console.log(`target: ${target.name}, ${total} places`);

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);
const shot = (page: Page, name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/passport-${name}.png` });
const escape = (text: string): string => text.replace(/[()[\]\\.*+?^$|]/g, "\\$&");

async function play(page: Page): Promise<void> {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(url);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

/** Teleport to a spot a few metres outside the footprint. */
async function standBeside(page: Page, place: Place, metres = 3): Promise<void> {
  const edge = Math.max(...place.rings.map((ring) => Math.hypot(ring[0]! - place.x, ring[1]! - place.z)));
  for (let angle = 0; angle < 360; angle += 20) {
    for (const r of [metres, metres + 2, metres + 4, 0]) {
      const x = place.x + Math.cos((angle * Math.PI) / 180) * (edge + r);
      const z = place.z + Math.sin((angle * Math.PI) / 180) * (edge + r);
      if (distanceToPlace(place, x, z) > (place.kind === "area" ? 9 : 4.5)) continue;
      if (await page.evaluate(([px, pz]) => window.__sim!.place(px!, pz!, 0), [x, z])) return;
    }
  }
  assert.fail(`no spot beside ${place.name}`);
}

try {
  mkdirSync("artifacts", { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "en-CA" });
  const page = await context.newPage();
  await play(page);
  assert.match(await page.locator("#passport-open").innerText(), new RegExp(`Passport 0/${total}`));

  // Staying counts; passing does not.
  await standBeside(page, target);
  await page.waitForTimeout(1000);
  assert.equal(await page.locator("#passport-toast").isHidden(), true, "no toast before a couple of seconds");
  await page.locator("#passport-toast").waitFor({ state: "visible", timeout: 6000 });
  const toast = await page.locator("#passport-toast").innerText();
  assert.match(toast, new RegExp(`^Visited: ${escape(target.name)}, \\d+ of ${total}$`));
  await shot(page, "1-toast");
  step(`toast after staying: "${toast}"`);

  // Progress survives a reload, from localStorage alone.
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), STORAGE_KEY);
  assert.equal(saved.v, 1);
  assert.ok(saved.visited.length >= 1);
  await page.reload();
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(2000);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  assert.match(await page.locator("#passport-open").innerText(), new RegExp(`Passport ${saved.visited.length}/${total}`));
  step("progress survives a reload");

  // Panel by keyboard: K opens, focus is inside, lists show names from the pack, heroes marked.
  await page.keyboard.press("KeyK");
  await page.locator("#passport-panel").waitFor({ state: "visible" });
  assert.equal(await page.locator("#passport-panel").getAttribute("role"), "dialog");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "passport-title");
  const names = new Set(places.map((p) => p.name));
  const shown = await page.locator("#passport-body li > span").evaluateAll((els) => els.map((el) => (el.firstChild as Text).textContent!));
  assert.ok(shown.length === total && shown.every((n) => names.has(n)), "every listed name is from the pack");
  assert.ok((await page.locator("#passport-body li.passport-hero").count()) >= 5, "hero landmarks are marked");
  assert.match(await page.locator("#passport-progress").innerText(), new RegExp(`^${saved.visited.length} of ${total} places visited$`));
  assert.match(await page.locator("#passport-privacy").innerText(), /never sent anywhere/);
  assert.ok((await page.locator("#passport-body").innerText()).includes(target.name));
  await shot(page, "2-panel");
  // Tab stays inside the dialog.
  for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => Boolean(document.activeElement?.closest("#passport-panel"))), true);
  step("K opens an accessible dialog with names, landmarks, progress and the privacy note");

  // Jump to an unvisited place through the wayfinding marker.
  const first = page.locator("#passport-body li:has(button)").first();
  const firstName = (await first.locator("span").first().evaluate((el) => (el.firstChild as Text).textContent!));
  await first.locator("button").click();
  await page.locator("#passport-panel").waitFor({ state: "hidden" });
  await page.locator("#wayfind-guide").waitFor({ state: "visible" });
  await page.waitForTimeout(400);
  assert.ok((await page.locator("#wayfind-text").innerText()).startsWith(firstName), "waypoint set to the chosen place");
  await shot(page, "3-waypoint");
  step(`waypoint set to ${firstName}`);

  // Escape closes only the passport, not the settings.
  await page.keyboard.press("KeyK");
  await page.keyboard.press("Escape");
  await page.locator("#passport-panel").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.getElementById("settings")!.hidden), true, "Escape does not open settings");
  step("Escape closes the passport only");

  // French.
  await page.selectOption("#language", "fr");
  await page.keyboard.press("KeyK");
  assert.match(await page.locator("#passport-title").innerText(), /Passeport du campus/);
  assert.match(await page.locator("#passport-privacy").innerText(), /Rien n’est envoyé ailleurs/);
  await shot(page, "4-french");
  await page.keyboard.press("Escape");
  await page.selectOption("#language", "en");

  // Reset needs a confirmation; cancelling keeps progress.
  await page.keyboard.press("KeyK");
  await page.locator("#passport-reset").click();
  await page.locator("#passport-confirm").waitFor({ state: "visible" });
  await shot(page, "5-confirm");
  await page.locator("#passport-confirm-no").click();
  assert.equal(await page.locator("#passport-confirm").isHidden(), true);
  assert.ok(await page.evaluate((key) => localStorage.getItem(key) !== null, STORAGE_KEY), "cancel keeps the record");
  await page.locator("#passport-reset").click();
  await page.locator("#passport-confirm-yes").click();
  assert.match(await page.locator("#passport-progress").innerText(), new RegExp(`^0 of ${total}`));
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY), null);
  await shot(page, "6-reset");
  step("reset asks first, cancel keeps progress, confirm clears it and the stored record");
  await context.close();

  // Corrupt stored data is ignored.
  const corrupt = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await corrupt.addInitScript((key) => localStorage.setItem(key, "{not json"), STORAGE_KEY);
  const cp = await corrupt.newPage();
  await play(cp);
  assert.match(await cp.locator("#passport-open").innerText(), new RegExp(`Passport 0/${total}`));
  step("corrupt stored data is ignored");
  await corrupt.close();

  // Storage blocked: the game starts and progress works for the session, with a notice.
  const blocked: BrowserContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await blocked.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });
  });
  const bp = await blocked.newPage();
  await play(bp);
  await standBeside(bp, target);
  await bp.locator("#passport-toast").waitFor({ state: "visible", timeout: 8000 });
  await bp.keyboard.press("KeyK");
  await bp.locator("#passport-nostorage").waitFor({ state: "visible" });
  await shot(bp, "7-blocked");
  step("storage blocked: still works, with a notice");
  await blocked.close();

  // Phone: touch, reduced motion, panel fits.
  const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const touch = await phone.newPage();
  await play(touch);
  const area = near("area", 0, 600)[0];
  await standBeside(touch, area ?? target, 3);
  await touch.locator("#passport-toast").waitFor({ state: "visible", timeout: 8000 });
  assert.equal(await touch.locator("#passport-toast").evaluate((el) => getComputedStyle(el).animationName), "none", "no toast animation with reduced motion");
  await shot(touch, "8-phone-toast");
  await touch.locator("#passport-open").tap();
  await touch.locator("#passport-panel").waitFor({ state: "visible" });
  const box = await touch.locator("#passport-panel").boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 780, "panel fits the phone");
  await shot(touch, "9-phone-panel");
  await touch.locator("#passport-close").tap();
  await touch.locator("#passport-panel").waitFor({ state: "hidden" });
  step("phone: toast, panel and buttons by touch, no animation under reduced motion");
  await phone.close();

  assert.deepEqual(problems.filter((p) => !/GPU stall|ReadPixels/.test(p)), []);
  console.log("passport browser check passed");
} finally {
  await browser.close();
  await web.close();
}
