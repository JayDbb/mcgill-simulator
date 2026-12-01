/**
 * "Find a building" in the built game, in headless Chrome with real key and mouse input.
 * Run `npm run build && node tests/wayfinding.browser.ts`. Screenshots go to artifacts/ (not committed).
 * `__sim.place` (the map's own teleport) is used only to get to a spot.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { distanceToPlace } from "../src/ui/wayfinding/navigation.ts";
import { buildPlaces, foldText } from "../src/ui/wayfinding/places.ts";
import { loadRealWorld } from "./helpers.ts";

const world = await loadRealWorld();
const places = buildPlaces(world);
const target = places
  .filter((p) => p.kind === "building" && /Building|Hall|Library|Centre|Pavilion|Redpath|Arena/.test(p.name))
  .map((p) => ({ p, d: Math.hypot(p.x - PLAY_SPAWN.x, p.z - PLAY_SPAWN.z) }))
  .filter(({ d }) => d > 90 && d < 260)
  .sort((a, b) => a.d - b.d)[0]!.p;
console.log(`target: ${target.name}`);

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);
const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const shot = (page: Page, name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/wayfinding-${name}.png` });
const arrowDegrees = (page: Page): Promise<number> =>
  page.locator("#wayfind-arrow").evaluate((el) => {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return (Math.atan2(m.b, m.a) * 180) / Math.PI;
  });

async function play(page: Page): Promise<void> {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(url);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
}

try {
  mkdirSync("artifacts", { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "en-CA" });
  await play(page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  // Open with the key, type an accent-free query, and choose with the keyboard alone.
  const before = await snapshot(page);
  await page.keyboard.press("KeyP");
  await page.locator("#wayfind-panel").waitFor({ state: "visible" });
  assert.equal(await page.evaluate(() => document.activeElement?.id), "wayfind-query");
  assert.equal(await page.locator("#wayfind-query").getAttribute("role"), "combobox");
  const query = foldText(target.name);
  await page.keyboard.type(query);
  assert.equal(await page.locator("#wayfind-query").getAttribute("aria-expanded"), "true");
  const names = await page.locator("#wayfind-list [role=option] span").allInnerTexts();
  assert.ok(names.includes(target.name), `${target.name} offered for "${query}"`);
  // Typing WASD-like letters must not have walked the avatar.
  const typed = await snapshot(page);
  assert.ok(Math.hypot(typed.position.x - before.position.x, typed.position.z - before.position.z) < 0.5, "typing does not move");
  await shot(page, "1-search");
  for (let i = names.indexOf(target.name); i > 0; i--) await page.keyboard.press("ArrowDown");
  assert.equal(await page.locator("#wayfind-list [aria-selected=true] span").innerText(), names[names.indexOf(target.name)]);
  step(`typed "${query}", ${names.length} matches, arrow keys move the selection`);
  await page.keyboard.press("Enter");
  await page.locator("#wayfind-panel").waitFor({ state: "hidden" });
  await page.locator("#wayfind-guide").waitFor({ state: "visible" });
  await page.waitForTimeout(500);
  const text = await page.locator("#wayfind-text").innerText();
  assert.match(text, new RegExp(`${target.name.replace(/[()[\]\\.*+?^$|]/g, "\\$&")}, \\d+ m`));
  const expected = Math.round(distanceToPlace(target, before.position.x, before.position.z));
  const shown = Number(/(\d+) m/.exec(text)![1]);
  assert.ok(Math.abs(shown - expected) < 8, `shown ${shown} m, expected about ${expected} m`);
  await shot(page, "2-arrow");
  step(`waypoint set: "${text}"`);

  // The arrow turns when the camera does.
  const a0 = await arrowDegrees(page);
  await page.mouse.move(640, 300);
  await page.mouse.down();
  await page.mouse.move(940, 300, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  const a1 = await arrowDegrees(page);
  assert.ok(Math.abs(a1 - a0) > 20, `arrow turned from ${a0.toFixed(0)} to ${a1.toFixed(0)} degrees`);
  await shot(page, "3-arrow-turned");
  step(`arrow turned ${a0.toFixed(0)} to ${a1.toFixed(0)} degrees with the camera`);

  // The full map shows the beacon and the name.
  await page.keyboard.press("KeyM");
  await page.locator("#full-map-canvas").waitFor();
  await page.waitForTimeout(400);
  await shot(page, "4-map");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);

  // O clears; P again sets; the button clears too.
  await page.keyboard.press("KeyO");
  await page.locator("#wayfind-guide").waitFor({ state: "hidden" });
  await page.keyboard.press("KeyP");
  await page.keyboard.type(query);
  await page.keyboard.press("Enter");
  await page.locator("#wayfind-guide").waitFor({ state: "visible" });
  await page.locator("#wayfind-clear").click();
  await page.locator("#wayfind-guide").waitFor({ state: "hidden" });
  step("O and the Clear button remove the waypoint");

  // Escape closes the search without opening settings.
  await page.keyboard.press("KeyP");
  await page.keyboard.press("Escape");
  await page.locator("#wayfind-panel").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.getElementById("settings")!.hidden), true, "Escape only closes the search");
  step("Escape closes the search");

  // French, accents ignored, and the note.
  await page.selectOption("#language", "fr");
  await page.keyboard.press("KeyP");
  await page.keyboard.type("bibliotheque");
  assert.match(await page.locator("#wayfind-note").innerText(), /pas un outil de sécurité ni d’accessibilité/);
  await shot(page, "5-french");
  await page.keyboard.press("Escape");
  await page.selectOption("#language", "en");
  assert.match(await page.locator("#wayfind-note").innerText(), /not a safety or accessibility tool/);

  // Arrival: walk (teleport) to within a few metres and the waypoint clears with a message.
  await page.keyboard.press("KeyP");
  await page.keyboard.type(query);
  await page.keyboard.press("Enter");
  await page.locator("#wayfind-guide").waitFor({ state: "visible" });
  let placed = false;
  for (let angle = 0; angle < 360 && !placed; angle += 30) {
    for (const r of [4, 8, 12]) {
      const edge = Math.max(...target.rings.map((ring) => Math.hypot(ring[0]! - target.x, ring[1]! - target.z)));
      const x = target.x + Math.cos((angle * Math.PI) / 180) * (edge + r);
      const z = target.z + Math.sin((angle * Math.PI) / 180) * (edge + r);
      if (distanceToPlace(target, x, z) > 12) continue;
      if (await page.evaluate(([px, pz]) => window.__sim!.place(px!, pz!, 0), [x, z])) { placed = true; break; }
    }
  }
  assert.ok(placed, "found a spot beside the building");
  await page.locator("#wayfind-guide").waitFor({ state: "hidden" });
  await page.waitForTimeout(300);
  assert.match(await page.locator("#wayfind-status").innerText(), new RegExp(`You have arrived at ${target.name.replace(/[()[\]\\.*+?^$|]/g, "\\$&")}`));
  await shot(page, "6-arrived");
  step("arrival clears the waypoint and says so");
  await page.close();

  const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const touch = await phone.newPage();
  await play(touch);
  await touch.locator("#wayfind-open").tap();
  await touch.locator("#wayfind-query").fill(foldText(target.name));
  await touch.locator("#wayfind-list [role=option]").first().tap();
  await touch.locator("#wayfind-guide").waitFor({ state: "visible" });
  await touch.waitForTimeout(400);
  await shot(touch, "7-phone");
  const box = await touch.locator("#wayfind-guide").boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= 390, "guide fits the phone width");
  step("phone: button and result by touch, guide inside the screen");
  await phone.close();

  assert.deepEqual(problems.filter((p) => !/GPU stall|ReadPixels/.test(p)), []);
  console.log("wayfinding browser check passed");
} finally {
  await browser.close();
  await web.close();
}
