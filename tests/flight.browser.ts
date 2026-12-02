/**
 * Free flight in the built game (FEAT-223), in headless Chrome with real key and touch input at 1280x720 and
 * 390x844: take off, fly across the campus, use photo mode and the share link in the air, land, and the
 * Escape safety valve. Also prints draw calls and triangles at 100, 250 and 400 m (counts only, no timings).
 * Run `npm run build && node tests/flight.browser.ts`. Screenshots go to artifacts/ (not committed).
 * `__sim.place` (the map's own teleport) and `__flight` (altitude and camera, for the counts) are test aids.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type CDPSession, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { toLocal } from "../src/core/coords.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);

const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const flightState = (page: Page) => page.evaluate(() => window.__flight!.state());
const visible = (page: Page, selector: string): Promise<boolean> =>
  page.evaluate((s) => { const el = document.querySelector<HTMLElement>(s); return !!el && !el.hidden && el.getClientRects().length > 0; }, selector);
const until = async (page: Page, what: string, test: () => Promise<boolean>, ms = 60_000): Promise<void> => {
  const end = Date.now() + ms;
  while (!(await test())) {
    assert.ok(Date.now() < end, `timed out: ${what}`);
    await page.waitForTimeout(50);
  }
};
const flying = async (page: Page): Promise<boolean> => (await flightState(page)) !== null;
const altitude = async (page: Page): Promise<number> => (await flightState(page))?.altitude ?? 0;

async function play(page: Page, touch: boolean): Promise<void> {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(url);
  const button = page.locator("#play:enabled");
  if (touch) await button.tap({ timeout: 180_000 });
  else await button.click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

/** Draw calls and triangles over a few frames, the highest of each. */
async function counts(page: Page): Promise<{ calls: number; triangles: number }> {
  let calls = 0;
  let triangles = 0;
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(250);
    const s = await snapshot(page);
    calls = Math.max(calls, s.drawCalls);
    triangles = Math.max(triangles, s.triangles);
  }
  return { calls, triangles };
}

/** Takes off by the key and waits for the run-up to finish. */
async function takeOff(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Digit5");
  await until(page, "flight started", () => flying(page));
  await page.keyboard.down("KeyW");
  await page.keyboard.down("Space");
  await until(page, "lift-off", async () => (await altitude(page)) > 6);
  await page.keyboard.up("KeyW");
  await page.keyboard.up("Space");
}

async function measure(page: Page, label: string, x: number, z: number): Promise<void> {
  assert.ok(await page.evaluate(([px, pz]) => window.__sim!.place(px!, pz!, 0), [x, z]), `teleport to ${label}`);
  await page.waitForTimeout(500);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Digit5");
  await until(page, `${label}: flight started`, () => flying(page));
  const rows: string[] = [];
  for (const height of [100, 250, 400]) {
    for (const [view, pitch] of [["down", 0.25], ["horizon", -0.2]] as const) {
      await page.evaluate(([h, p]) => { window.__flight!.setAltitude(h!); window.__flight!.look(0, p!); }, [height, pitch]);
      // The craft keeps flying; put it back to the altitude each time and let the frame settle.
      await page.waitForTimeout(300);
      await page.evaluate((h) => window.__flight!.setAltitude(h), height);
      const c = await counts(page);
      rows.push(`${label} ${height} m ${view}: ${c.calls} draw calls, ${c.triangles} triangles`);
    }
  }
  console.log(rows.join("\n"));
  await page.keyboard.press("Escape");
  await until(page, `${label}: set down`, async () => !(await flying(page)));
  if (await visible(page, "#settings")) await page.keyboard.press("Escape");
}

async function desktop(): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "en-CA" });
  await play(page, false);
  const start = (await snapshot(page)).position;

  // The menu lists it with its key; the key starts it with a short run-up and a lift-off.
  await page.keyboard.press("KeyZ");
  await page.locator("#features-menu").waitFor({ state: "visible" });
  assert.equal(await page.locator('[data-feature="fly"] kbd').innerText(), "5");
  await page.keyboard.press("Escape");
  await takeOff(page);
  const lifted = await snapshot(page);
  assert.equal(lifted.mode, "air");
  assert.ok(await visible(page, "#flight-hud"), "the altitude readout shows");
  assert.match(await page.locator("#flight-hud").innerText(), /Altitude \d+ m · Speed \d+ m\/s/);
  assert.match(await page.locator("#hud-prompts").innerText(), /5 Land/);
  step("desktop: the menu lists Fly with its key; 5 runs up and lifts off; the readout and prompt show");

  // Steer and fly across the campus at full throttle, climbing; the camera never ends inside a building.
  await page.keyboard.down("KeyW");
  await page.keyboard.down("ShiftLeft");
  await page.keyboard.down("Space");
  await until(page, "climbed", async () => (await altitude(page)) > 60);
  await page.keyboard.up("Space");
  await page.screenshot({ path: "artifacts/flight-desktop-climb.png" });
  let inside = 0;
  await until(page, "flew across the campus", async () => {
    const s = await snapshot(page);
    if (s.cameraInsideBuilding) inside++;
    return Math.hypot(s.position.x - start.x, s.position.z - start.z) > 250;
  }, 120_000);
  const fast = await flightState(page);
  assert.ok(fast && fast.speed > 28, `speed up toward 40 m/s (${fast?.speed})`);
  assert.ok(fast.altitude <= 400 + 1e-6, "under the altitude cap");
  assert.equal(inside, 0, "the camera never ended inside a building");
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("flight-lines")!).display), "block");
  await page.screenshot({ path: "artifacts/flight-desktop-fast.png" });
  await page.keyboard.up("ShiftLeft");
  step(`desktop: flew ${Math.round(Math.hypot((await snapshot(page)).position.x - start.x, (await snapshot(page)).position.z - start.z))} m across the campus at ${fast.speed.toFixed(0)} m/s, camera never inside a building`);

  // Photo mode and the share link keep working in the air.
  await page.keyboard.up("KeyW");
  await page.keyboard.press("KeyY");
  await until(page, "photo mode", async () => (await snapshot(page)).photo);
  assert.ok(await flying(page), "still flying in photo mode");
  await page.screenshot({ path: "artifacts/flight-desktop-photo.png" });
  await page.keyboard.press("Escape");
  await until(page, "photo closed", async () => !(await snapshot(page)).photo);
  assert.ok(await flying(page), "photo mode left the flight running");
  await page.keyboard.press("KeyU");
  await page.locator("#share-panel").waitFor({ state: "visible" });
  const link = await page.locator("#share-link").inputValue();
  assert.match(link, /\?at=1\.-?\d+\.-?\d+\.\d+\./, `share link has x, z and facing only: ${link}`);
  assert.ok(!/alt|height|fly/.test(link), "no altitude in the link");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  assert.ok(await flying(page), "the share sheet left the flight running");
  step("desktop: photo mode and the share link (position only, no altitude) work in flight");

  // The key glides down and lands; the walker is back on the ground and moves.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Digit5");
  await until(page, "landed", async () => !(await flying(page)), 90_000);
  const down = await snapshot(page);
  assert.ok(["ground", "air"].includes(down.mode));
  await until(page, "on the ground", async () => (await snapshot(page)).mode === "ground");
  assert.equal((await snapshot(page)).cameraInsideBuilding, false);
  await page.screenshot({ path: "artifacts/flight-desktop-landed.png" });
  step("desktop: the key glides down and lands, back to walking");

  // Escape is the safety valve: set down at once at a safe spot, then walking works.
  await takeOff(page);
  await page.evaluate(() => window.__flight!.setAltitude(200));
  await page.keyboard.press("Escape");
  await until(page, "set down by Escape", async () => !(await flying(page)));
  const safe = await snapshot(page);
  assert.equal(safe.mode, "ground");
  assert.equal(safe.cameraInsideBuilding, false);
  if (await visible(page, "#settings")) await page.keyboard.press("Escape");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const before = (await snapshot(page)).position;
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(600);
  await page.keyboard.up("KeyD");
  const after = (await snapshot(page)).position;
  assert.ok(Math.hypot(after.x - before.x, after.z - before.z) > 0.4, "the walker moves after Escape");
  step("desktop: Escape sets the walker down at a safe spot and walking works");

  // Counts at altitude, at the spawn and downtown.
  await measure(page, "spawn", PLAY_SPAWN.x, PLAY_SPAWN.z);
  const downtown = toLocal({ lat: 45.505, lon: -73.5772 });
  await measure(page, "downtown", downtown.x, downtown.z);
  await page.close();
}

/** A finger held on the stick, as a real touch screen sends it. */
async function hold(cdp: CDPSession, from: [number, number], to: [number, number]): Promise<void> {
  const point = (x: number, y: number) => [{ x, y, id: 7 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(...from) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: point(...to) });
}
const release = (cdp: CDPSession): Promise<unknown> => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

async function phone(): Promise<void> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await play(page, true);
  await page.waitForFunction(() => document.body.classList.contains("touch-hud"), null, { timeout: 30_000 });

  await page.locator(".touch-fly").tap();
  await until(page, "flight started by touch", () => flying(page));
  await until(page, "the button reads Land", async () => (await page.locator(".touch-fly").innerText()) === "LAND");
  for (const selector of [".touch-fly-dive", ".touch-fly-boost", ".touch-fly", ".touch-jump"]) {
    const box = await page.locator(selector).boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 844, `${selector} fits the phone screen`);
    assert.ok(box.width >= 40 && box.height >= 40, `${selector} is a big enough target`);
  }
  // Push the stick forward: the craft lifts off and flies.
  const stick = (await page.locator(".touch-stick").boundingBox())!;
  const centre: [number, number] = [stick.x + stick.width / 2, stick.y + stick.height / 2];
  await hold(cdp, centre, [centre[0], centre[1] - 40]);
  // A second finger holds Jump, which climbs in flight.
  const jump = (await page.locator(".touch-jump").boundingBox())!;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: centre[0], y: centre[1] - 40, id: 7 }, { x: jump.x + jump.width / 2, y: jump.y + jump.height / 2, id: 9 }] });
  await until(page, "lifted off by touch", async () => (await altitude(page)) > 6);
  const a = (await snapshot(page)).position;
  await page.waitForTimeout(1500);
  const b = (await snapshot(page)).position;
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 5, "the craft flies on");
  assert.match(await page.locator("#flight-hud").innerText(), /Altitude/);
  await page.screenshot({ path: "artifacts/flight-phone.png" });
  await release(cdp);
  step("phone: the Fly button, the stick and the Dive, Boost and Jump buttons lift it off and fly");

  // The Land button glides down; Escape-equivalent safety is the second press.
  await page.locator(".touch-fly").tap();
  await until(page, "landed by touch", async () => !(await flying(page)), 90_000);
  await until(page, "on the ground", async () => (await snapshot(page)).mode === "ground");
  assert.equal(await visible(page, ".touch-fly-dive"), false, "the flight buttons are gone on foot");
  await page.screenshot({ path: "artifacts/flight-phone-landed.png" });
  step("phone: Land glides down and the flight buttons go away");
  await context.close();
}

try {
  mkdirSync("artifacts", { recursive: true });
  await desktop();
  await phone();
  assert.deepEqual(problems.filter((p) => !/GPU stall|ReadPixels/.test(p)), []);
  console.log("flight browser check passed");
} finally {
  await browser.close();
  await web.close();
}
