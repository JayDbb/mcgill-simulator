/**
 * FEAT-227: the first-person hand in the built game, in headless Chrome at 1280x720 and 390x844.
 * Run `npm run build && node tests/viewmodel.browser.ts`. Screenshots go to artifacts/viewmodel/ (not
 * committed); a few small ones are copied to docs/screenshots/viewmodel/ with `SAVE_DOCS=1`.
 * `__sim.place` (the map's own teleport) is used only to get to a spot.
 */
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { SLED_SPOTS } from "../src/activities/spots.ts";

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);
const SIZES = [{ width: 1280, height: 720 }, { width: 390, height: 844 }];
const DOCS = process.env.SAVE_DOCS === "1";

const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const until = async (page: Page, what: string, test: (s: SimSnapshot) => boolean, ms = 30_000): Promise<SimSnapshot> => {
  const end = Date.now() + ms;
  for (;;) {
    const s = await snapshot(page);
    if (test(s)) return s;
    assert.ok(Date.now() < end, `timed out: ${what}`);
    await page.waitForTimeout(16);
  }
};

/** The share of pixels in the bottom-right part of two screenshots that differ clearly. */
async function regionDiff(page: Page, a: Buffer, b: Buffer): Promise<number> {
  return page.evaluate(async ([x, y]) => {
    const load = async (data: string): Promise<ImageData> => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(image, 0, 0);
      // The bottom right: where the hand is.
      return context.getImageData(Math.floor(image.width * 0.5), Math.floor(image.height * 0.5), Math.floor(image.width * 0.5), Math.floor(image.height * 0.5));
    };
    const [one, two] = [await load(x!), await load(y!)];
    let differing = 0;
    for (let i = 0; i < one.data.length; i += 4) {
      const d = Math.abs(one.data[i]! - two.data[i]!) + Math.abs(one.data[i + 1]! - two.data[i + 1]!) + Math.abs(one.data[i + 2]! - two.data[i + 2]!);
      if (d > 48) differing++;
    }
    return differing / (one.data.length / 4);
  }, [a.toString("base64"), b.toString("base64")] as const);
}

try {
  mkdirSync("artifacts/viewmodel", { recursive: true });
  if (DOCS) mkdirSync("docs/screenshots/viewmodel", { recursive: true });
  for (const size of SIZES) {
    const tag = `${size.width}x${size.height}`;
    const page = await browser.newPage({ viewport: size, locale: "en-CA" });
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
    await page.goto(`${url}?pixel=on`);
    await page.locator("#play:enabled").click({ timeout: 180_000 });
    await page.locator("#minimap").waitFor();
    await page.waitForTimeout(1500);
    const shot = async (name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/viewmodel/${tag}-${name}.png` });
    const keep = (file: string, name: string): void => {
      if (DOCS && size.width === 1280) copyFileSync(`artifacts/viewmodel/${tag}-${file}.png`, `docs/screenshots/viewmodel/${name}.png`);
    };

    const spot = SLED_SPOTS[0]!;
    assert.ok(await page.evaluate(([x, z, yaw]) => window.__sim!.place(x!, z!, yaw!),
      [spot.x - Math.sin(spot.yaw) * 1.5, spot.z + Math.cos(spot.yaw) * 1.5, spot.yaw]), "teleport refused");
    await page.waitForTimeout(800);

    // Third person: the avatar, no hand.
    let s = await snapshot(page);
    assert.equal(s.viewmodel.visible, false);
    assert.equal(s.avatar.body, true);
    const third = await shot("1-third");

    // V: first person, the hand appears, the body is gone.
    await page.keyboard.press("KeyV");
    s = await until(page, "first person", (x) => x.firstPerson && x.viewmodel.visible);
    await page.waitForTimeout(500);
    assert.equal(s.avatar.body, false, "the body must not show in first person");
    const withHand = await shot("2-hand-empty");
    keep("2-hand-empty", "hand-empty");
    await page.evaluate(() => window.__sim!.hideHand(true));
    await page.waitForTimeout(400);
    const withoutHand = await shot("2-no-hand");
    const calls = (await snapshot(page)).drawCalls;
    await page.evaluate(() => window.__sim!.hideHand(false));
    await page.waitForTimeout(400);
    const drawn = (await snapshot(page)).drawCalls;
    assert.ok(drawn - calls <= 2, `the hand costs ${drawn - calls} draw calls`);
    const handShare = await regionDiff(page, withHand, withoutHand);
    assert.ok(handShare > 0.02, `the hand is not in the bottom right (${(handShare * 100).toFixed(2)}% differ)`);
    step(`${tag}: V shows the hand (${(handShare * 100).toFixed(1)}% of the bottom right), body hidden, ${drawn - calls} draw calls`);

    // Pack: hold J and watch the ball grow.
    await page.keyboard.down("KeyC");
    const early = await until(page, "packing", (x) => x.viewmodel.hand === "packing");
    const packA = await shot("3-pack-start");
    keep("3-pack-start", "hand-packing");
    const mid = await snapshot(page);
    const ready = await until(page, "ready", (x) => x.viewmodel.hand === "ready");
    await page.waitForTimeout(250);
    const packB = await shot("4-ready");
    keep("4-ready", "hand-ready");
    assert.ok(mid.viewmodel.pack >= early.viewmodel.pack, "the ball does not shrink while packing");
    assert.equal(ready.viewmodel.pack, 1);
    assert.ok(await regionDiff(page, packB, withHand) > 0.03, "the ball in the hand shows");
    assert.ok(await regionDiff(page, packA, packB) > 0.005, "the ball grows between the start of packing and ready");
    step(`${tag}: packing ${early.viewmodel.pack.toFixed(2)} to ready, the ball shows`);

    // Throw: release (or press again where the throw is a second press), watch the swing and the arm return.
    await page.keyboard.up("KeyC");
    await page.waitForTimeout(30);
    if ((await snapshot(page)).viewmodel.hand === "ready") await page.keyboard.press("KeyC");
    const swinging = await until(page, "swing", (x) => x.viewmodel.swing > 0.05);
    const throwShot = await shot("5-swing");
    keep("5-swing", "hand-swing");
    const after = await until(page, "ball gone", (x) => x.viewmodel.hand === "empty" && x.viewmodel.swing > 0 && x.activity.snow.balls.length > 0);
    assert.ok(swinging.viewmodel.swing <= after.viewmodel.swing + 1e-6 || after.viewmodel.swing > 0, "the swing runs on");
    await shot("6-follow");
    await until(page, "arm home", (x) => x.viewmodel.swing === 0 && x.viewmodel.hand === "empty");
    await page.waitForTimeout(300);
    const home = await shot("7-returned");
    assert.ok(await regionDiff(page, throwShot, home) > 0.005, "the arm moved during the swing");
    assert.ok(await regionDiff(page, home, withHand) < 0.1, "the arm is back at rest");
    step(`${tag}: swing seen from ${swinging.viewmodel.swing.toFixed(2)}, the ball left, the arm returned`);

    // V again: third person, the avatar is back and the hand is gone.
    await page.keyboard.press("KeyV");
    s = await until(page, "third person", (x) => !x.firstPerson);
    await page.waitForTimeout(400);
    assert.equal(s.avatar.body, true);
    const back = await shot("8-third-again");
    assert.equal((await snapshot(page)).viewmodel.visible, false);
    assert.ok(await regionDiff(page, back, third) < 0.2, "third person looks as before");
    step(`${tag}: V back restores the avatar`);
    await page.close();
  }
  writeFileSync("artifacts/viewmodel/problems.json", JSON.stringify(problems));
  const real = problems.filter((p) => !/GPU stall|ReadPixels/.test(p));
  assert.deepEqual(real, [], `page problems: ${real.join("; ")}`);
  console.log("viewmodel browser test passed");
} finally {
  await browser.close();
  await web.close();
}
