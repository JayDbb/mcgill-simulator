/**
 * Tennis in the built game (FEAT-221), in headless Chrome with real key and touch input: teleport
 * to a court, see the prompt, start, serve, play until a point is scored, and leave with Escape.
 * Run `npm run build && node tests/tennis.browser.ts`. Screenshots go to artifacts/ (not committed).
 * `__sim.place` (the map's own teleport) is used only to get to a spot.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { blockLayout, courtPlaces } from "../src/activities/tennis/court.ts";

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);

const layout = blockLayout();
const court = courtPlaces(layout)[3]!;

const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const prompt = (page: Page): Promise<string> => page.locator("#hud-prompts").innerText();
const shot = (page: Page, name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/tennis-${name}.png` });
const until = async (page: Page, what: string, test: (s: SimSnapshot) => boolean, ms = 90_000): Promise<SimSnapshot> => {
  const end = Date.now() + ms;
  for (;;) {
    const s = await snapshot(page);
    if (test(s)) return s;
    assert.ok(Date.now() < end, `timed out: ${what}`);
    await page.waitForTimeout(40);
  }
};
const pointsPlayed = (s: SimSnapshot): number =>
  s.tennis ? s.tennis.points[0] + s.tennis.points[1] + 4 * (s.tennis.games[0] + s.tennis.games[1]) : 0;

async function play(page: Page): Promise<void> {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(url);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
}

/** Stands nine metres behind the net of one court, looking at it. */
async function goToCourt(page: Page): Promise<void> {
  const x = court.x + layout.along.x * 9;
  const z = court.z + layout.along.z * 9;
  const yaw = Math.atan2(-layout.along.x, layout.along.z);
  const placed = await page.evaluate(([px, pz, heading]) => window.__sim!.place(px!, pz!, heading!), [x, z, yaw]);
  assert.ok(placed, "tennis court: teleport refused");
  await page.waitForTimeout(700);
}

async function check(width: number, height: number, touch: boolean): Promise<void> {
  const label = `${width}x${height}${touch ? "-touch" : ""}`;
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: "en-CA" });
  const page = await context.newPage();
  await play(page);
  await page.selectOption("#language", "en");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await goToCourt(page);
  const before = await snapshot(page);
  assert.equal(before.tennis, null);
  assert.match(await prompt(page), /play tennis/);
  await shot(page, `${label}-1-court`);

  const cdp = touch ? await context.newCDPSession(page) : null;
  const hold = async (ms: number): Promise<void> => {
    if (cdp) {
      const box = (await page.locator(".touch-tennis-swing").boundingBox())!;
      const point = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
      await page.waitForTimeout(ms);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await page.keyboard.down("Digit7");
      await page.waitForTimeout(ms);
      await page.keyboard.up("Digit7");
    }
  };

  if (!touch) {
    // Enter from the page body opens the campus chat (the swing key is not Enter), and Escape closes it.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("Enter");
    await page.locator("#chat-panel:not([hidden])").waitFor({ timeout: 5000 });
    // Escape in the text field is the field's own; leave the field, then Escape closes the panel.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.keyboard.press("Escape");
    await page.locator("#chat-panel[hidden]").waitFor({ state: "attached", timeout: 5000 });
    step(`${label}: Enter from the body opens the chat`);
  }

  if (touch) await page.locator(".touch-tennis").tap();
  else await page.keyboard.press("KeyF");
  const started = await until(page, "game started", (s) => s.tennis !== null);
  assert.equal(started.tennis!.mode, "match");
  assert.ok(started.tennis!.player.z > 5, `the player stands at their own end (z ${started.tennis!.player.z})`);
  await page.waitForTimeout(400);
  assert.ok(await page.locator("#tennis-hud").isVisible(), "score board shows");
  assert.match(await page.locator("#tennis-hud").innerText(), /You 0 · 0 AI/);
  assert.match(await prompt(page), /Esc leaves/);
  await shot(page, `${label}-2-started`);

  // Serve if it is our turn: hold to toss, let go near the top of the toss.
  const serving = (await snapshot(page)).tennis!.server === 0;
  if (serving) {
    await until(page, "ready to serve", (s) => s.tennis?.phase === "serve" && s.tennis.swing === "idle");
    await hold(430);
    await until(page, "ball served", (s) => (s.tennis?.rallyHits ?? 0) >= 1 || s.tennis?.phase !== "serve");
    await shot(page, `${label}-3-served`);
  }

  // Let the game run: the AI serves and returns, and a point is scored one way or another.
  let shotRally = false;
  const scored = await until(page, "a point is scored", (s) => {
    if (!shotRally && s.tennis && s.tennis.phase === "rally" && s.tennis.ballWorld.y > 1.5) {
      shotRally = true;
      void shot(page, `${label}-4-rally`);
    }
    return pointsPlayed(s) > 0;
  }, 120_000);
  assert.ok(pointsPlayed(scored) >= 1);
  await shot(page, `${label}-5-point`);
  step(`${label}: started, served and scored (${scored.tennis!.points.join("-")}, games ${scored.tennis!.games.join("-")})`);

  // Leave with Escape (a button on a phone): the game ends and the settings panel stays shut.
  if (touch) await page.locator(".touch-tennis").tap();
  else await page.keyboard.press("Escape");
  await until(page, "game left", (s) => s.tennis === null, 5000);
  await page.waitForTimeout(300);
  assert.ok(!(await page.locator("#tennis-hud").isVisible()), "score board hides");
  if (!touch) assert.equal(await page.locator("#settings:not([hidden])").count(), 0, "Escape left tennis without opening settings");
  await shot(page, `${label}-6-left`);
  step(`${label}: left the game`);

  if (!touch) {
    // Enter is not the swing key: held during a practice rally it does not wind up the racket.
    await page.keyboard.press("KeyF");
    await until(page, "second game started", (s) => s.tennis !== null);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.waitForTimeout(400);
    await page.keyboard.down("Enter");
    await page.waitForTimeout(500);
    const during = await snapshot(page);
    await page.keyboard.up("Enter");
    assert.equal(during.tennis!.swing, "idle", "Enter does not swing");
    step(`${label}: Enter does not swing during a rally`);
  }
  await context.close();
}

try {
  mkdirSync("artifacts", { recursive: true });
  await check(1280, 720, false);
  await check(390, 844, true);
  assert.deepEqual(problems, []);
  step("no page or console errors");
} finally {
  await browser.close();
  await web.close();
}
