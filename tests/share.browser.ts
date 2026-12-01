/**
 * "Share this place" in the built game, in headless Chrome with real key, mouse and touch input.
 * Run `npm run build && node tests/share.browser.ts`. Screenshots go to artifacts/ (not committed).
 * `__sim.place` (the map's own teleport) is used only to get to a spot to share.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type BrowserContext, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { loadRealWorld } from "./helpers.ts";

const world = await loadRealWorld();
// A point well inside a big building, for the interior link.
const inside = world.buildings
  .filter((b) => b.solid && b.rings[0]!.every((v, i) => (i % 2 === 0 ? v > world.bounds.minX + 60 && v < world.bounds.maxX - 60 : v > world.bounds.minZ + 60 && v < world.bounds.maxZ - 60)))
  .map((b) => {
    const r = b.rings[0]!;
    let cx = 0, cz = 0;
    const n = r.length / 2;
    for (let i = 0; i < r.length; i += 2) { cx += r[i]!; cz += r[i + 1]!; }
    let area = 0;
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length;
      area += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!;
    }
    return { x: Math.round(cx / n), z: Math.round(cz / n), area: Math.abs(area) / 2 };
  })
  .sort((a, b) => b.area - a.area)[0]!;
console.log(`interior point: ${inside.x}, ${inside.z}`);

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);
const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const shot = (page: Page, name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/share-${name}.png` });

async function play(page: Page, query = ""): Promise<void> {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  page.on("dialog", (d) => { problems.push(`dialog: ${d.message()}`); void d.dismiss(); });
  await page.goto(`${url}${query}`);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

async function open(context: BrowserContext, query: string): Promise<Page> {
  const page = await context.newPage();
  await play(page, query);
  return page;
}

try {
  mkdirSync("artifacts", { recursive: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 }, locale: "en-CA", permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await open(context, "");

  // The key makes a link from the current spot and copies it.
  let spot = { x: 0, z: 0 };
  let placed = false;
  for (const [dx, dz] of [[-12, 9], [-15, -6], [8, 14], [-20, 0], [0, -20]] as const) {
    spot = { x: PLAY_SPAWN.x + dx, z: PLAY_SPAWN.z + dz };
    placed = await page.evaluate(([x, z]) => window.__sim!.place(x!, z!, 1.2), [spot.x, spot.z]);
    if (placed) break;
  }
  assert.ok(placed, "placed");
  await page.selectOption("#hud-time", "night");
  await page.selectOption("#hud-weather", "rain");
  await page.selectOption("#hud-season", "autumn");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("KeyK");
  await page.locator("#share-panel").waitFor({ state: "visible" });
  const link = await page.locator("#share-link").inputValue();
  assert.match(link, /\?at=1\.-?\d+\.-?\d+\.\d+\.nra$/);
  assert.equal(new URL(link).searchParams.size, 1, "only the share parameter is in the link");
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), link);
  assert.match(await page.locator("#share-status").innerText(), /Link copied/);
  await shot(page, "1-panel");
  step(`K copies ${link}`);
  await page.keyboard.press("Escape");
  await page.locator("#share-panel").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.getElementById("settings")!.hidden), true, "Escape only closes the panel");

  // Opening the link starts the player there, with the same environment.
  const second = await open(context, new URL(link).search);
  const there = await snapshot(second);
  assert.ok(Math.hypot(there.position.x - spot.x, there.position.z - spot.z) <= 1.01, "starts at the shared spot");
  assert.deepEqual([there.weather, there.season], ["rain", "autumn"]);
  assert.equal(await second.locator("#hud-time").inputValue(), "night");
  await second.waitForTimeout(500);
  await shot(second, "2-opened");
  step("link starts the player at the shared place with time, weather and season");
  await second.close();

  // French and a blocked clipboard: the field stays visible and selectable.
  await page.addInitScript(() => undefined);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("blocked")) }, configurable: true });
    document.execCommand = () => false;
  });
  await page.selectOption("#language", "fr");
  await page.keyboard.press("KeyK");
  await page.locator("#share-panel").waitFor({ state: "visible" });
  await page.waitForTimeout(300);
  assert.match(await page.locator("#share-status").innerText(), /copie a été bloquée/);
  assert.equal(await page.locator("#share-link").getAttribute("readonly"), "");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "share-link");
  assert.equal(await page.locator("#share-link").inputValue(), link);
  assert.equal(await page.locator("#share-open").innerText(), "Partager cet endroit");
  await shot(page, "3-blocked-french");
  await page.selectOption("#language", "en");
  assert.match(await page.locator("#share-help").innerText(), /Nothing about you/);
  step("blocked clipboard: message in French, link left selected in the field");
  await page.keyboard.press("Escape");
  await page.close();

  // Hostile links must never throw, run code, or put the player in a wall.
  const hostile: Array<[string, string]> = [
    ["huge", "?at=1.9999999.9999999.0.dcw"],
    ["huge-negative", "?at=1.-9999999.-9999999.99999.dcw"],
    ["too-long-number", "?at=1.99999999999999999999.5.0.dcw"],
    ["NaN", "?at=1.NaN.NaN.NaN.dcw"],
    ["Infinity", "?at=1.Infinity.-Infinity.0.dcw"],
    ["script", `?at=${encodeURIComponent("<script>window.__pwned=1</script>")}`],
    ["img", `?at=${encodeURIComponent("1.0.0.0.<img src=x onerror=window.__pwned=1>")}`],
    ["javascript", "?at=javascript:window.__pwned=1"],
    ["empty", "?at="],
    ["interior", `?at=1.${inside.x}.${inside.z}.0.dcm`],
  ];
  const hostileContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  for (const [name, query] of hostile) {
    const bad = await open(hostileContext, query);
    const snap = await snapshot(bad);
    const { x, z, y } = snap.position;
    assert.ok([x, y, z].every(Number.isFinite), `${name}: finite position`);
    assert.ok(x >= world.bounds.minX && x <= world.bounds.maxX && z >= world.bounds.minZ && z <= world.bounds.maxZ, `${name}: inside the world`);
    assert.equal(snap.cameraInsideBuilding, false, `${name}: camera not inside a building`);
    assert.equal(await bad.evaluate(() => (window as unknown as { __pwned?: number }).__pwned), undefined, `${name}: nothing ran`);
    if (name === "interior") {
      const walked = Math.hypot(x - inside.x, z - inside.z);
      assert.ok(walked > 0, "interior start moved out of the building");
      await bad.waitForTimeout(500);
      await shot(bad, "4-interior");
      console.log(`     interior (${inside.x}, ${inside.z}) -> (${x.toFixed(1)}, ${z.toFixed(1)}), ${walked.toFixed(1)} m`);
    }
    if (["huge", "NaN", "script", "empty"].includes(name)) await shot(bad, `5-hostile-${name}`);
    step(`hostile link "${name}": starts safely at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    await bad.close();
  }
  await hostileContext.close();

  // ?pose= still holds the camera, and wins over a share link.
  const posed = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  posed.on("pageerror", (e) => problems.push(e.message));
  await posed.goto(`${url}?pose=vista&at=1.50.50.0.dcw`);
  await posed.locator("body[data-pose-ready]").waitFor({ timeout: 90_000 });
  await shot(posed, "6-pose");
  step("?pose=vista still works");
  await posed.close();
  await context.close();

  // Touch: the button is tappable, the panel fits a phone, and the field can be copied by hand.
  const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const touch = await open(phone, "");
  await touch.locator("#share-open").tap();
  await touch.locator("#share-panel").waitFor({ state: "visible" });
  await touch.waitForTimeout(400);
  await shot(touch, "7-phone");
  const box = await touch.locator("#share-panel").boundingBox();
  assert.ok(box && box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 780, "panel fits the phone");
  const target = (await touch.locator("#share-copy").boundingBox())!;
  assert.ok(target.height >= 36, `touch target is large enough (${target.height} px)`);
  step("phone: tap opens the panel inside the screen");
  await phone.close();

  assert.deepEqual(problems.filter((p) => !/GPU stall|ReadPixels/.test(p)), []);
  console.log("share browser check passed");
} finally {
  await browser.close();
  await web.close();
}
