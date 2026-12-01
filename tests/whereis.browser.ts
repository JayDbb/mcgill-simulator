/**
 * "Where on campus is this?" in the built game, in headless Chrome with real key, mouse and touch input.
 * Run `npm run build && node tests/whereis.browser.ts`. Screenshots go to artifacts/ (not committed).
 * `__sim.place` (the map's own teleport) is used only to get to a spot.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type BrowserContext, type Page } from "playwright-core";
import { preview } from "vite";
import { distanceToPlace } from "../src/ui/wayfinding/navigation.ts";
import { buildPlaces } from "../src/ui/wayfinding/places.ts";
import { eligiblePlaces, mulberry32, pickRounds } from "../src/ui/whereis/selection.ts";
import { loadRealWorld } from "./helpers.ts";

const SEED = 4242;
const world = await loadRealWorld();
const rounds = pickRounds(eligiblePlaces(buildPlaces(world)), mulberry32(SEED));
console.log(`rounds: ${rounds.map((p) => p.name).join(" | ")}`);

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = `${web.resolvedUrls!.local[0]!}?whereisSeed=${SEED}`;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);
const shot = (page: Page, name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/whereis-${name}.png` });

async function play(page: Page): Promise<void> {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => { problems.push(e.message); console.log("PAGEERROR", e.message); });
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(url);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

/** How many distinct colours a canvas holds, as a stand-in for "a picture was drawn". */
const colours = (page: Page): Promise<number> =>
  page.locator("#whereis-clue").evaluate((canvas: HTMLCanvasElement) => {
    const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97) seen.add(((data[i]! >> 4) << 8) | ((data[i + 1]! >> 4) << 4) | (data[i + 2]! >> 4));
    return seen.size;
  });

async function goTo(page: Page, place: (typeof rounds)[number]): Promise<void> {
  const edge = Math.max(...place.rings.map((ring) => Math.hypot(ring[0]! - place.x, ring[1]! - place.z)));
  for (const r of [0, 3, 6, 10]) {
    for (let angle = 0; angle < 360; angle += 30) {
      const x = place.x + Math.cos((angle * Math.PI) / 180) * (r === 0 ? 0 : edge + r);
      const z = place.z + Math.sin((angle * Math.PI) / 180) * (r === 0 ? 0 : edge + r);
      if (distanceToPlace(place, x, z) > 12) continue;
      if (await page.evaluate(([px, pz]) => window.__sim!.place(px!, pz!, 0), [x, z])) return;
    }
  }
  assert.fail(`no spot at ${place.name}`);
}

const answerName = (page: Page): Promise<string> => page.locator("#whereis-title").innerText();

try {
  mkdirSync("artifacts", { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "en-CA" });
  await play(page);

  // I opens the intro dialog with focus inside it; Escape closes it.
  await page.keyboard.press("KeyI");
  await page.locator("#whereis-dialog").waitFor({ state: "visible" });
  assert.equal(await page.locator("#whereis-dialog").getAttribute("role"), "dialog");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "whereis-start");
  assert.match(await page.locator("#whereis-dialog").innerText(), /press I/);
  await shot(page, "1-intro");
  await page.keyboard.press("Escape");
  await page.locator("#whereis-dialog").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.getElementById("settings")!.hidden), true, "Escape only closes the game");
  step("I opens an accessible dialog, Escape closes it");

  // Start with the keyboard alone: Tab to Start is the first focus, Enter begins.
  await page.keyboard.press("KeyI");
  await page.locator("#whereis-dialog").waitFor({ state: "visible" });
  await page.keyboard.press("Enter");
  await page.locator("#whereis-round").waitFor({ state: "visible" });
  await page.waitForTimeout(500);
  assert.match(await page.locator("#whereis-head").innerText(), /Round 1 of 10 · Score 0/);
  const distinct = await colours(page);
  assert.ok(distinct > 12, `the clue picture has ${distinct} colour cells`);
  const spoiler = await page.locator("#whereis-round").evaluate((el) => el.innerHTML);
  assert.ok(!spoiler.includes(rounds[0]!.name), "the answer's name is not in the clue panel");
  await shot(page, "2-round1");
  step(`round 1 clue picture drawn (${distinct} colour cells), name hidden`);

  // A text hint costs a fifth.
  await page.locator("#whereis-hint-button").click();
  const hint = await page.locator("#whereis-hint").innerText();
  assert.match(hint, /about \d+ m across/);
  await shot(page, "3-hint");
  step(`text hint: "${hint}"`);

  // Guess from the spawn with K: far away, hint used.
  await page.keyboard.press("KeyI");
  await page.locator("#whereis-next").waitFor({ state: "visible" });
  assert.equal(await answerName(page), `It was ${rounds[0]!.name}`);
  const first = await page.locator("#whereis-result").innerText();
  assert.match(first, /You were .+ away\./);
  assert.match(first, /fifth/);
  await page.locator("#wayfind-guide").waitFor({ state: "visible" });
  assert.match(await page.locator("#wayfind-text").innerText(), new RegExp(rounds[0]!.name.replace(/[()[\]\\.*+?^$|]/g, "\\$&")));
  await shot(page, "4-reveal");
  step(`reveal names the place and sets the waypoint: "${first}"`);
  await page.keyboard.press("Enter");

  // Round 2: walk (teleport) onto the place and confirm: full marks.
  await page.locator("#whereis-round").waitFor({ state: "visible" });
  assert.match(await page.locator("#whereis-head").innerText(), /Round 2 of 10 · Score \d+/);
  await page.locator("#wayfind-guide").waitFor({ state: "hidden" });
  await goTo(page, rounds[1]!);
  await page.waitForTimeout(300);
  await page.keyboard.press("KeyI");
  await page.locator("#whereis-next").waitFor({ state: "visible" });
  assert.equal(await answerName(page), `It was ${rounds[1]!.name}`);
  assert.match(await page.locator("#whereis-result").innerText(), /right there\. 1000 points in \d+ s\./);
  await shot(page, "5-perfect");
  step("standing on the place scores 1000");
  await page.locator("#whereis-next").click();

  // Skip the rest, with the mouse and the keyboard.
  for (let n = 3; n <= 10; n++) {
    await page.locator("#whereis-round").waitFor({ state: "visible" });
    await page.locator("#whereis-skip").click();
    await page.locator("#whereis-next").waitFor({ state: "visible" });
    assert.match(await page.locator("#whereis-result").innerText(), /Skipped\. 0 points in \d+ s\./);
    if (n < 10) await page.keyboard.press("Enter");
  }
  await page.locator("#whereis-next").click();
  await page.locator("#whereis-final").waitFor({ state: "visible" });
  const final = await page.locator("#whereis-final").innerText();
  assert.match(final, /You scored \d+ of 10000\./);
  assert.equal(await page.locator("#whereis-dialog li").count(), 10);
  await shot(page, "6-summary");
  const saved = await page.evaluate(() => localStorage.getItem("mcgill.whereis.v1"));
  const best = (JSON.parse(saved!) as { best: number }).best;
  assert.ok(best >= 1000, "best score saved");
  step(`summary "${final}", best ${best} saved in localStorage`);
  await page.locator("#whereis-close").click();
  await page.locator("#whereis-dialog").waitFor({ state: "hidden" });

  // Reopen: best score shown, French strings, text-only mode.
  await page.selectOption("#language", "fr");
  await page.keyboard.press("KeyI");
  assert.match(await page.locator("#whereis-dialog").innerText(), new RegExp(`Meilleur score : ${best} sur 10000`));
  await page.locator("#whereis-text-only").check();
  await shot(page, "7-french-intro");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "whereis-start");
  await page.keyboard.press("Enter");
  await page.locator("#whereis-round").waitFor({ state: "visible" });
  assert.equal(await page.locator("#whereis-clue").isHidden(), true, "no picture in text-only mode");
  assert.match(await page.locator("#whereis-hint").innerText(), /Un bâtiment|Un espace ouvert/);
  assert.equal(await page.locator("#whereis-hint-button").isHidden(), true);
  await shot(page, "8-french-text-only");
  assert.deepEqual(JSON.parse((await page.evaluate(() => localStorage.getItem("mcgill.whereis.v1")))!).textOnly, true);
  step("French strings, best score shown, text-only clue");
  await page.locator("#whereis-quit").click();
  await page.locator("#whereis-round").waitFor({ state: "hidden" });
  await page.selectOption("#language", "en");
  await page.close();

  // Reduced motion and blocked storage.
  const calm: BrowserContext = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" });
  await calm.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
  });
  const still = await calm.newPage();
  await play(still);
  await still.keyboard.press("KeyI");
  await still.locator("#whereis-dialog").waitFor({ state: "visible" });
  assert.equal(await still.locator("#whereis-dialog").evaluate((el) => getComputedStyle(el).animationName), "none");
  await still.keyboard.press("Enter");
  await still.locator("#whereis-round").waitFor({ state: "visible" });
  await still.keyboard.press("KeyI");
  await still.locator("#whereis-next").waitFor({ state: "visible" });
  step("reduced motion: no animation; storage blocked: the game still plays");
  await calm.close();

  // Phone: touch only.
  const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  const touch = await phone.newPage();
  await play(touch);
  await touch.locator("#whereis-open").tap();
  await touch.locator("#whereis-start").tap();
  await touch.locator("#whereis-round").waitFor({ state: "visible" });
  await touch.waitForTimeout(500);
  await shot(touch, "9-phone-round");
  for (const id of ["#whereis-round", "#whereis-guess", "#whereis-skip"]) {
    const box = await touch.locator(id).boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 390 && box.y >= 0 && box.y + box.height <= 780, `${id} fits the phone screen`);
  }
  await touch.locator("#whereis-guess").tap();
  await touch.locator("#whereis-next").waitFor({ state: "visible" });
  await shot(touch, "10-phone-reveal");
  step("phone: open, start, guess and next by touch, all inside the screen");
  await phone.close();

  assert.deepEqual(problems.filter((p) => !/GPU stall|ReadPixels/.test(p)), []);
  console.log("whereis browser check passed");
} finally {
  await browser.close();
  await web.close();
}
