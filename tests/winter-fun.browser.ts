/**
 * The snowman and the campus tour in the built game (FEAT-225), in headless Chrome with real key and touch
 * input. Desktop: roll, stack three balls with the context action, dress from the quick menu, reload and find
 * it again, see it melt in summer; then the tour from the quick menu, the wayfinding marker, a stop card on
 * arrival, progress kept across a reload, and French. Touch (390x844): the Snowman and Dress buttons and the
 * Tour button. Run `npm run build && node tests/winter-fun.browser.ts`. Screenshots go to artifacts/ (not
 * committed). `__sim.place` (the map's own teleport) is used only to get to a spot or to take a step on a phone.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { distanceToPlace } from "../src/ui/wayfinding/navigation.ts";
import { TOUR_STOPS, tourPlaces } from "../src/winterfun/tourLogic.ts";
import { loadRealWorld } from "./helpers.ts";

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);
const places = tourPlaces(await loadRealWorld());
const placeOf = (id: string) => places.find((p) => p.stop.id === id)!;

const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const prompt = (page: Page): Promise<string> => page.locator("#hud-prompts").innerText();
const shot = (page: Page, name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/winter-fun-${name}.png` });
/** The HUD prompt updates once per frame, so wait for it. */
async function promptShows(page: Page, pattern: RegExp, ms = 4000): Promise<void> {
  const end = Date.now() + ms;
  let last = "";
  while (Date.now() < end) {
    last = await prompt(page).catch(() => "");
    if (pattern.test(last)) return;
    await page.waitForTimeout(60);
  }
  assert.match(last, pattern);
}
const stored = (page: Page, key: string): Promise<unknown> =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null") as unknown, key);
const until = async (page: Page, what: string, test: (s: SimSnapshot) => boolean, ms = 20_000): Promise<SimSnapshot> => {
  const end = Date.now() + ms;
  for (;;) {
    const s = await snapshot(page);
    if (test(s)) return s;
    assert.ok(Date.now() < end, `timed out: ${what}`);
    await page.waitForTimeout(40);
  }
};
const blur = (page: Page): Promise<void> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
/** Game heading that faces from (ax, az) toward (bx, bz): 0 is north (-z), clockwise. */
const heading = (ax: number, az: number, bx: number, bz: number): number => Math.atan2(bx - ax, -(bz - az));

async function play(page: Page): Promise<void> {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(url);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  await page.selectOption("#language", "en");
  await page.selectOption("#hud-season", "winter");
  await blur(page);
}

async function placeAt(page: Page, x: number, z: number, yaw: number): Promise<void> {
  const ok = await page.evaluate(([px, pz, h]) => window.__sim!.place(px!, pz!, h!), [x, z, yaw]);
  assert.ok(ok, `teleport refused at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  await page.waitForTimeout(500);
}

/** Teleports to a free spot within the arrival distance of a stop's footprint, looking at it: the middle first, then just outside its outline. */
async function goNear(page: Page, id: string): Promise<void> {
  const place = placeOf(id);
  const candidates: [number, number][] = [];
  for (const radius of [4, 7, 10, 13, 2]) {
    for (let k = 0; k < 8; k++) candidates.push([place.x + Math.cos((k / 8) * Math.PI * 2) * radius, place.z + Math.sin((k / 8) * Math.PI * 2) * radius]);
  }
  for (const ring of place.rings) {
    const n = ring.length / 2;
    const stride = Math.max(1, Math.floor(n / 24));
    for (let i = 0; i < n; i += stride) {
      const vx = ring[i * 2]!;
      const vz = ring[i * 2 + 1]!;
      const d = Math.hypot(vx - place.x, vz - place.z) || 1;
      for (const out of [4, 8]) candidates.push([vx + ((vx - place.x) / d) * out, vz + ((vz - place.z) / d) * out]);
    }
  }
  for (const [x, z] of candidates) {
    const ok = await page.evaluate(([px, pz, h]) => window.__sim!.place(px!, pz!, h!), [x, z, heading(x, z, place.x, place.z)]);
    if (!ok) continue;
    await page.waitForTimeout(250);
    const at = (await snapshot(page)).position;
    if (distanceToPlace(place, at.x, at.z) <= 13) return;
  }
  assert.fail(`no free spot near the stop ${id}`);
}

const MENU_ENTRY = (id: string): string => `#features-list [data-feature="${id}"]`;
async function menuPress(page: Page, id: string, touch: boolean): Promise<void> {
  if (touch) await page.locator(".touch-menu").tap();
  else await page.keyboard.press("KeyZ");
  await page.locator("#features-menu:not([hidden])").waitFor();
  if (touch) await page.locator(MENU_ENTRY(id)).tap();
  else await page.locator(MENU_ENTRY(id)).click();
  await page.locator("#features-menu[hidden]").waitFor({ state: "attached" });
  await page.waitForTimeout(150);
}

/** Open ground at least 25 m from every stop (E at a stop reads about the stop), found by trying spots near Lower Field. */
let snow = { x: 0, z: 0 };
async function findSnow(page: Page): Promise<void> {
  const base = placeOf("lower-field");
  for (const radius of [60, 90, 120, 150]) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const x = base.x + Math.cos(a) * radius;
      const z = base.z + Math.sin(a) * radius;
      if (places.some((p) => distanceToPlace(p, x, z) < 25)) continue;
      const ok = await page.evaluate(([px, pz]) => window.__sim!.place(px!, pz!, 0), [x, z]);
      if (!ok) continue;
      await page.waitForTimeout(200);
      const at = (await snapshot(page)).position;
      if (places.some((p) => distanceToPlace(p, at.x, at.z) < 25)) continue;
      snow = { x: at.x, z: at.z };
      return;
    }
  }
  assert.fail("no open ground away from the stops");
}

async function snowmanDesktop(page: Page): Promise<number> {
  await findSnow(page);
  await placeAt(page, snow.x, snow.z, 0);
  const before = await snapshot(page);
  assert.equal(before.winterFun.snowmen, 0);
  assert.ok(!(await page.locator(".touch-snowman").isVisible()), "no touch button on desktop");

  // Roll a first ball: F, then walk forward (W) so it grows, F again to set it down.
  await page.keyboard.press("KeyF");
  const rolling = await until(page, "rolling", (s) => s.winterFun.rolling !== null);
  assert.ok(rolling.winterFun.rolling! < 0.3);
  await promptShows(page, /Rolling snow/);
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1300);
  await page.keyboard.up("KeyW");
  const grown = await snapshot(page);
  assert.ok(grown.winterFun.rolling! > rolling.winterFun.rolling! + 0.1, `the ball grew (${grown.winterFun.rolling})`);
  await shot(page, "desktop-1-rolling");
  await page.keyboard.press("KeyF");
  await until(page, "first ball set down", (s) => s.winterFun.snowmen === 1 && s.winterFun.rolling === null);
  await promptShows(page, /Ball 1 of 3/);

  // Two more balls: roll a little, walk back toward the snowman (S), set it down.
  for (let n = 2; n <= 3; n++) {
    await page.keyboard.press("KeyF");
    await until(page, "rolling again", (s) => s.winterFun.rolling !== null);
    await page.keyboard.down("KeyS");
    await page.waitForTimeout(500);
    await page.keyboard.up("KeyS");
    await page.keyboard.press("KeyF");
    await until(page, `ball ${n}`, (s) => s.winterFun.rolling === null);
    const saved = (await stored(page, "mcgill.snowmen.v1")) as { snowmen: { balls: number[] }[] };
    assert.equal(saved.snowmen.length, 1, "balls stack on the same snowman");
    assert.equal(saved.snowmen[0]!.balls.length, n);
  }
  const done = (await stored(page, "mcgill.snowmen.v1")) as { snowmen: { balls: number[]; x: number; z: number; accessories: string[] }[] };
  const radii = done.snowmen[0]!.balls;
  assert.ok(radii[0]! > radii[1]! && radii[1]! > radii[2]!, "each ball is smaller than the one below");
  step("desktop: rolled and stacked three balls with the context action");

  // Dress from the quick menu: carrot, scarf, buttons, hat.
  const snowman = done.snowmen[0]!;
  const faceFrom = { x: snowman.x + 2, z: snowman.z + 2.4 };
  await placeAt(page, faceFrom.x, faceFrom.z, heading(faceFrom.x, faceFrom.z, snowman.x, snowman.z));
  await blur(page);
  await page.keyboard.press("KeyZ");
  await page.locator(MENU_ENTRY("snowman-dress")).waitFor();
  await page.locator(MENU_ENTRY("snowman-knock")).waitFor();
  await shot(page, "desktop-2-menu");
  await page.keyboard.press("Escape");
  for (let n = 1; n <= 4; n++) {
    await menuPress(page, "snowman-dress", false);
    const now = (await stored(page, "mcgill.snowmen.v1")) as { snowmen: { accessories: string[] }[] };
    assert.equal(now.snowmen[0]!.accessories.length, n);
  }
  const dressed = (await stored(page, "mcgill.snowmen.v1")) as { snowmen: { accessories: string[] }[] };
  assert.deepEqual(dressed.snowmen[0]!.accessories, ["carrot", "scarf", "buttons", "hat"]);
  await page.waitForTimeout(500);
  // Keep the walker out of the picture (a test aid), so the snowman can be seen.
  await page.evaluate(() => window.__sim!.hideAvatar(true));
  await page.waitForTimeout(300);
  await shot(page, "desktop-3-snowman");
  await page.evaluate(() => window.__sim!.hideAvatar(false));
  step("desktop: dressed it from the quick menu (carrot, scarf, buttons, hat)");
  return 1;
}

async function snowmanSurvives(page: Page): Promise<void> {
  const saved = (await stored(page, "mcgill.snowmen.v1")) as { snowmen: { x: number; z: number }[] };
  const s = saved.snowmen[0]!;
  await placeAt(page, s.x + 4, s.z + 2, heading(s.x + 4, s.z + 2, s.x, s.z));
  const snap = await snapshot(page);
  assert.equal(snap.winterFun.snowmen, 1, "the snowman is back after a reload");
  assert.equal(snap.winterFun.melt, 1);
  await shot(page, "desktop-4-after-reload");
  await page.selectOption("#hud-season", "summer");
  await blur(page);
  await until(page, "melted", (x) => x.winterFun.melt === 0, 10_000);
  assert.equal((await snapshot(page)).winterFun.snowmen, 1, "melting hides it but keeps it");
  assert.ok(!(await page.locator(".touch-snowman").isVisible()));
  await page.keyboard.press("KeyZ");
  assert.equal(await page.locator(MENU_ENTRY("snowman")).count(), 0, "not offered outside winter");
  await page.keyboard.press("Escape");
  await shot(page, "desktop-5-summer");
  await page.selectOption("#hud-season", "winter");
  await blur(page);
  await until(page, "back in winter", (x) => x.winterFun.melt === 1, 10_000);
  step("desktop: it survived a reload, melted in summer, and returned in winter");
}

async function tourDesktop(page: Page): Promise<void> {
  const first = placeOf("gates");
  // Not started: walking to a stop does nothing by itself; E there offers the tour.
  await goNear(page, "gates");
  await page.waitForTimeout(400);
  assert.equal(await page.locator("#tour:not([hidden])").count(), 0, "no card before the tour is started");
  await promptShows(page, /campus tour|read about/i);
  await page.keyboard.press("KeyF");
  await page.locator("#tour:not([hidden])").waitFor();
  assert.equal(await page.locator("#tour-title").innerText(), "Campus tour");
  assert.equal((await snapshot(page)).winterFun.tourOpen, true);
  await shot(page, "desktop-6-tour-overview");
  await page.keyboard.press("Escape");
  await page.locator("#tour[hidden]").waitFor({ state: "attached" });
  assert.equal(await page.locator("#settings:not([hidden])").count(), 0, "Escape closed the card, not the settings");

  // From the quick menu: start, and the wayfinding marker points to the first stop.
  await placeAt(page, snow.x, snow.z, 0);
  await blur(page);
  await menuPress(page, "campus-tour", false);
  await page.locator("#tour:not([hidden])").waitFor();
  await page.locator("#tour-primary").click();
  await page.locator("#wayfind-guide:not([hidden])").waitFor();
  assert.match(await page.locator("#wayfind-text").innerText(), /Roddick Gates/);
  assert.ok(first.stop.id === "gates");
  await shot(page, "desktop-7-marker");

  // Arriving opens the card for that stop and writes it to the progress.
  await goNear(page, "gates");
  await page.locator("#tour:not([hidden])").waitFor();
  assert.equal(await page.locator("#tour-title").innerText(), "Roddick Gates");
  assert.match(await page.locator("#tour-progress").innerText(), /Stop 1 of 12/);
  assert.ok((await page.locator("#tour-text").innerText()).length > 80);
  await shot(page, "desktop-8-stop-card");
  assert.deepEqual(await stored(page, "mcgill.campustour.v1"), { v: 1, visited: ["gates"], started: true });
  // Next stop: Lower Field borders the gates, so standing here the tour arrives at it at once and its card opens.
  await page.locator("#tour-primary").click();
  await page.waitForFunction(() => document.querySelector("#tour-title")?.textContent === "Lower Field" && !(document.querySelector("#tour") as HTMLElement).hidden);
  assert.match(await page.locator("#tour-progress").innerText(), /Stop 2 of 12/);
  // Its Next button points the wayfinding marker at the far-off Redpath Museum.
  await page.locator("#tour-primary").click();
  await page.locator("#tour[hidden]").waitFor({ state: "attached" });
  await page.locator("#wayfind-guide:not([hidden])").waitFor();
  assert.match(await page.locator("#wayfind-text").innerText(), /Redpath Museum/);
  assert.deepEqual(await stored(page, "mcgill.campustour.v1"), { v: 1, visited: ["gates", "lower-field"], started: true });
  step("desktop: tour started from the menu, marker set, stop card on arrival, progress saved");

  // French card.
  await page.selectOption("#language", "fr");
  await blur(page);
  await goNear(page, "gates");
  await blur(page);
  await page.keyboard.press("KeyF");
  await page.locator("#tour:not([hidden])").waitFor();
  assert.equal(await page.locator("#tour-title").innerText(), "Roddick Gates");
  assert.match(await page.locator("#tour-progress").innerText(), /Étape 1 sur 12/);
  assert.match(await page.locator("#tour-text").innerText(), /piliers de pierre/);
  await shot(page, "desktop-9-card-fr");
  await page.keyboard.press("Escape");
  await page.selectOption("#language", "en");
  await blur(page);
  step("desktop: a visited stop's card is read again with F, in French too");
}

async function tourAllStops(page: Page): Promise<void> {
  // Walk (teleport) the remaining stops in order; each opens its card, and Next moves the marker.
  for (let i = 2; i < TOUR_STOPS.length; i++) {
    const stop = TOUR_STOPS[i]!;
    await goNear(page, stop.id);
    await page.locator("#tour:not([hidden])").waitFor();
    assert.match(await page.locator("#tour-progress").innerText(), new RegExp(`Stop ${i + 1} of ${TOUR_STOPS.length}`), stop.id);
    await page.locator("#tour-primary").click();
    await page.locator("#tour[hidden]").waitFor({ state: "attached" });
    // The marker now points at the next stop that is not right here.
    if (stop.id === "pumping-station") {
      await page.locator("#wayfind-guide:not([hidden])").waitFor();
      assert.match(await page.locator("#wayfind-text").innerText(), /Leacock/);
    }
  }
  assert.equal((await snapshot(page)).winterFun.tourVisited, TOUR_STOPS.length);
  await page.keyboard.press("KeyZ");
  await page.locator(MENU_ENTRY("campus-tour")).click();
  assert.match(await page.locator("#tour-progress").innerText(), /All 12 stops visited/);
  await shot(page, "desktop-10-tour-done");
  await page.locator("#tour-secondary").click();
  assert.deepEqual(await stored(page, "mcgill.campustour.v1"), { v: 1, visited: [], started: false });
  await page.keyboard.press("Escape");
  step("desktop: all twelve stops in order, then start over");
}

async function touchRun(): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: "en-CA" });
  const page = await context.newPage();
  await play(page);
  await findSnow(page);
  await placeAt(page, snow.x, snow.z, 0);
  await page.locator(".touch-snowman").waitFor({ state: "visible" });
  assert.ok(await page.locator(".touch-campus-tour").isVisible());
  assert.ok(!(await page.locator(".touch-snowman-dress").isVisible()), "Dress shows only beside a snowman");
  await shot(page, "touch-1-buttons");

  // Roll by tapping the button and stepping (each hop is a short walk for the game), then set it down.
  await page.locator(".touch-snowman").tap();
  await until(page, "rolling by touch", (s) => s.winterFun.rolling !== null);
  for (let i = 0; i < 10; i++) {
    const at = (await snapshot(page)).position;
    await page.evaluate(([x, z]) => window.__sim!.place(x!, z!, 0), [at.x, at.z - 0.6]);
    await page.waitForTimeout(120);
  }
  assert.ok((await snapshot(page)).winterFun.rolling! > 0.35, "the ball grew while stepping");
  await page.locator(".touch-snowman").tap();
  await until(page, "set down by touch", (s) => s.winterFun.snowmen === 1 && s.winterFun.rolling === null);
  // A second and a third ball.
  for (let n = 2; n <= 3; n++) {
    await page.locator(".touch-snowman").tap();
    await until(page, "rolling", (s) => s.winterFun.rolling !== null);
    await page.locator(".touch-snowman").tap();
    await until(page, "set down", (s) => s.winterFun.rolling === null);
  }
  const saved = (await stored(page, "mcgill.snowmen.v1")) as { snowmen: { balls: number[] }[] };
  assert.equal(saved.snowmen[0]!.balls.length, 3);
  await page.locator(".touch-snowman-dress").waitFor({ state: "visible" });
  for (let n = 1; n <= 4; n++) await page.locator(".touch-snowman-dress").tap();
  const dressed = (await stored(page, "mcgill.snowmen.v1")) as { snowmen: { accessories: string[] }[] };
  assert.equal(dressed.snowmen[0]!.accessories.length, 4);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__sim!.hideAvatar(true));
  await page.waitForTimeout(300);
  await shot(page, "touch-2-snowman");
  await page.evaluate(() => window.__sim!.hideAvatar(false));
  step("touch: Snowman and Dress buttons built and dressed a snowman");

  // The tour on a phone: the Tour button, Start, then a stop card.
  await page.locator(".touch-campus-tour").tap();
  await page.locator("#tour:not([hidden])").waitFor();
  await shot(page, "touch-3-tour-overview");
  await page.locator("#tour-primary").tap();
  await page.locator("#wayfind-guide:not([hidden])").waitFor();
  await goNear(page, "gates");
  await page.locator("#tour:not([hidden])").waitFor();
  const box = (await page.locator("#tour-card").boundingBox())!;
  assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 844, "the card fits the phone screen");
  await shot(page, "touch-4-stop-card");
  await page.locator("#tour-primary").tap();
  await page.locator("#tour[hidden]").waitFor({ state: "attached" });
  step("touch: Tour button, Start, stop card on arrival, Next stop");
  await context.close();
}

try {
  mkdirSync("artifacts", { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "en-CA" });
  const page = await context.newPage();
  await play(page);
  await snowmanDesktop(page);
  await page.reload();
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  await page.selectOption("#hud-season", "winter");
  await blur(page);
  await snowmanSurvives(page);
  await tourDesktop(page);
  await page.reload();
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  await page.selectOption("#hud-season", "winter");
  await blur(page);
  assert.equal((await snapshot(page)).winterFun.tourVisited, 2, "tour progress survived the reload");
  step("desktop: tour progress survived a reload");
  await tourAllStops(page);
  await context.close();
  await touchRun();
  assert.deepEqual(problems, []);
  step("no page or console errors");
} finally {
  await browser.close();
  await web.close();
}
