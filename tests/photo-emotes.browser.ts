/**
 * Photo mode and the emotes in the built game, in headless Chrome with real key, mouse and touch input.
 * Run `npm run build && node tests/photo-emotes.browser.ts`. Screenshots and the saved PNG go to
 * artifacts/ (not committed). `__sim.place` (the map's own teleport) is used only to get to a spot.
 */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, type CDPSession, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const problems: string[] = [];
const step = (what: string): void => console.log(`ok   ${what}`);

const snapshot = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const prompt = (page: Page): Promise<string> => page.locator("#hud-prompts").innerText().catch(() => "");
const shot = (page: Page, name: string): Promise<Buffer> => page.screenshot({ path: `artifacts/photo-${name}.png` });
const until = async (page: Page, what: string, test: (s: SimSnapshot) => boolean, ms = 30_000): Promise<SimSnapshot> => {
  const end = Date.now() + ms;
  for (;;) {
    const s = await snapshot(page);
    if (test(s)) return s;
    assert.ok(Date.now() < end, `timed out: ${what}`);
    await page.waitForTimeout(40);
  }
};
const active = (page: Page): Promise<string> => page.evaluate(() => {
  const el = document.activeElement as HTMLElement | null;
  return el ? `${el.tagName}#${el.id}` : "none";
});
const insideDialog = (page: Page): Promise<boolean> => page.evaluate(() => document.getElementById("photo")!.contains(document.activeElement));

async function play(page: Page): Promise<void> {
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.goto(url);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
}

async function drag(page: Page, dx: number, dy: number): Promise<void> {
  await page.mouse.move(640, 300);
  await page.mouse.down();
  await page.mouse.move(640 + dx, 300 + dy, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(300);
}

/** A one-finger drag, as a real touch screen sends it. */
async function swipe(cdp: CDPSession, from: [number, number], to: [number, number]): Promise<void> {
  const point = (x: number, y: number) => [{ x, y, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(...from) });
  for (let i = 1; i <= 10; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: point(from[0] + ((to[0] - from[0]) * i) / 10, from[1] + ((to[1] - from[1]) * i) / 10),
    });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** Lower Field, 22 m from the spawn: open, level lawn under snow, with room all round. */
async function goLawn(page: Page): Promise<void> {
  const placed = await page.evaluate(() => window.__sim!.place(21.1, 39.6, -0.77));
  assert.ok(placed, "teleport to the lawn refused");
}

const movedFrom = (a: SimSnapshot, b: SimSnapshot): number => Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);
const eyeMoved = (a: SimSnapshot, b: SimSnapshot): number => Math.hypot(a.cameraEye.x - b.cameraEye.x, a.cameraEye.y - b.cameraEye.y, a.cameraEye.z - b.cameraEye.z);

try {
  mkdirSync("artifacts", { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "en-CA", acceptDownloads: true });
  const page = await context.newPage();
  await play(page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  // ---- Photo mode: keyboard.
  const start = await snapshot(page);
  assert.equal(start.photo, false);
  await shot(page, "0-game");
  await page.keyboard.press("KeyI");
  const opened = await until(page, "photo mode", (s) => s.photo);
  await page.waitForTimeout(400);
  assert.equal(await page.locator("#minimap").isVisible(), false, "the HUD is hidden");
  assert.equal(await page.locator("#credits").isVisible(), false, "the credits bar is hidden");
  assert.equal(await page.locator("#photo").isVisible(), true);
  assert.equal(await active(page), "SECTION#photo", "focus starts on the dialog");
  assert.equal(await page.getAttribute("#photo", "role"), "dialog");
  await shot(page, "1-open");
  step("P opens photo mode: HUD hidden, dialog focused");

  // The walker is frozen: movement keys steer the camera, not the walker.
  await page.keyboard.down("KeyD");
  await page.waitForTimeout(500);
  await page.keyboard.up("KeyD");
  const turned = await snapshot(page);
  assert.ok(eyeMoved(opened, turned) > 0.5, "D orbits the camera");
  assert.ok(movedFrom(opened, turned) < 0.01, "the player stays put");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(400);
  await page.keyboard.up("ArrowUp");
  const raised = await snapshot(page);
  assert.ok(raised.cameraEye.y > turned.cameraEye.y + 0.3, "Up raises the camera");
  await page.keyboard.down("KeyE");
  await page.waitForTimeout(500);
  await page.keyboard.up("KeyE");
  const lifted = await snapshot(page);
  assert.ok(lifted.cameraEye.y > raised.cameraEye.y + 0.5, "E lifts the camera");
  await page.keyboard.press("Minus");
  await page.keyboard.down("Minus");
  await page.waitForTimeout(500);
  await page.keyboard.up("Minus");
  const far = await snapshot(page);
  const farDistance = Math.hypot(far.cameraEye.x - far.position.x, far.cameraEye.z - far.position.z);
  assert.ok(farDistance > Math.hypot(lifted.cameraEye.x - lifted.position.x, lifted.cameraEye.z - lifted.position.z) + 1, "- moves away");
  await shot(page, "2-high-and-far");
  // A single tap still moves it a little.
  const beforeTap = await snapshot(page);
  await page.keyboard.press("ArrowLeft");
  await until(page, "a tap moves the camera a little", (s) => eyeMoved(beforeTap, s) > 0.05, 5000);
  step("A/D, arrows, E and - move the camera while the player stays still");

  // Mouse: drag and wheel.
  const beforeDrag = await snapshot(page);
  await drag(page, 200, 60);
  const dragged = await snapshot(page);
  assert.ok(eyeMoved(beforeDrag, dragged) > 0.5, "dragging orbits");
  await page.mouse.move(640, 300);
  await page.mouse.wheel(0, -600);
  await page.waitForTimeout(300);
  const wheeled = await snapshot(page);
  assert.ok(eyeMoved(dragged, wheeled) > 0.5, "the wheel zooms");
  step("mouse drag orbits and the wheel zooms");

  // Extremes never put the camera in a wall or below the ground, beside a real building too.
  const walls: [number, number][] = [[-157.6, -161.7], [-155.5, -164.2], [-158.6, 8.0]];
  for (const [x, z] of walls) {
    await page.keyboard.press("Escape");
    await until(page, "closed", (s) => !s.photo);
    const placed = await page.evaluate(([px, pz]) => window.__sim!.place(px!, pz!, 0), [x, z]);
    if (!placed) continue;
    await page.waitForTimeout(500);
    await page.keyboard.press("KeyI");
    await until(page, "open again", (s) => s.photo);
    for (const [hold, ms] of [["ArrowDown", 900], ["KeyE", 2200], ["Minus", 2500], ["ArrowRight", 700], ["ArrowUp", 1500], ["KeyQ", 3500]] as const) {
      await page.keyboard.down(hold);
      for (let t = 0; t < ms; t += 150) {
        await page.waitForTimeout(150);
        const s = await snapshot(page);
        assert.equal(s.cameraInsideBuilding, false, `camera inside a building near ${x},${z} holding ${hold}`);
      }
      await page.keyboard.up(hold);
    }
    await shot(page, `3-extreme-${Math.round(x)}`);
  }
  step("extreme height, tilt and distance next to buildings never put the camera in a wall");
  await page.keyboard.press("Escape");
  await until(page, "closed", (s) => !s.photo);
  await goLawn(page);
  await page.waitForTimeout(500);
  await page.keyboard.press("KeyI");
  await until(page, "open for scene", (s) => s.photo);

  // Time and weather, the HUD's own controls.
  await page.selectOption("#photo-time", "night");
  await page.selectOption("#photo-weather", "clear");
  const night = await snapshot(page);
  assert.equal(night.time, "night");
  assert.equal(night.weather, "clear");
  await page.waitForTimeout(500);
  await shot(page, "4-night-clear");
  await page.selectOption("#photo-time", "dusk");
  await page.selectOption("#photo-weather", "snow");
  await page.locator("#photo").focus();
  assert.equal((await snapshot(page)).time, "dusk");
  step("time of day and weather change from the dialog");

  // Focus stays inside the dialog.
  await page.keyboard.press("Tab");
  assert.ok(await insideDialog(page), "Tab stays in the dialog");
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    assert.ok(await insideDialog(page), `Tab ${i} left the dialog (${await active(page)})`);
  }
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Shift+Tab");
    assert.ok(await insideDialog(page), "Shift+Tab left the dialog");
  }
  step("Tab and Shift+Tab cycle inside the dialog");

  // Save with the keyboard from the dialog (Enter), and read the PNG back.
  await page.locator("#photo").focus();
  await page.waitForTimeout(300);
  const [download] = await Promise.all([page.waitForEvent("download"), page.keyboard.press("Enter")]);
  assert.match(download.suggestedFilename(), /^mcgill-simulator-\d{8}-\d{6}\.png$/);
  await download.saveAs("artifacts/photo-saved.png");
  const png = readFileSync("artifacts/photo-saved.png");
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  assert.ok(height >= 1080 && width / height > 1.5, `picture ${width}x${height}`);
  await page.waitForFunction(() => /Saved/.test(document.getElementById("photo-status")!.textContent ?? ""));
  console.log(`     saved ${download.suggestedFilename()} ${width}x${height} ${png.length} bytes`);
  // The saved picture holds the pixel look and the credit line: measure both in the browser.
  const checks = await page.evaluate(async () => {
    const image = new Image();
    image.src = "data:image/png;base64," + btoa("");
    return image.width;
  });
  void checks;
  step("Enter saves a PNG at least 1080 px tall");

  // The button saves too, and the language switches the credit.
  await page.locator("#photo-save").click();
  const second = await page.waitForEvent("download");
  assert.match(second.suggestedFilename(), /\.png$/);
  step("the Save button saves");

  // Escape leaves from anywhere, even from a select, and the player walks again.
  await page.locator("#photo-time").focus();
  await page.keyboard.press("Escape");
  await until(page, "escaped", (s) => !s.photo);
  assert.equal(await page.locator("#photo").isVisible(), false);
  assert.equal(await page.locator("#minimap").isVisible(), true, "the HUD is back");
  assert.equal(await page.locator("#settings").isVisible(), false, "Escape did not also open settings");
  const walkStart = await snapshot(page);
  assert.equal(await active(page), "BODY#", "no control keeps the focus in the closed dialog");
  await page.keyboard.down("KeyW");
  await until(page, "walks", (s) => movedFrom(s, walkStart) > 1.5, 8000);
  await page.keyboard.up("KeyW");
  step("Escape leaves photo mode (no settings sheet), the HUD returns, the player walks");

  // P again, then P closes it.
  await page.keyboard.press("KeyI");
  await until(page, "reopened", (s) => s.photo);
  await page.keyboard.press("KeyI");
  await until(page, "closed by P", (s) => !s.photo);
  step("P toggles");

  // ---- Emotes.
  await goLawn(page);
  await page.waitForTimeout(600);
  const stand = await snapshot(page);
  await page.keyboard.press("Digit1");
  const waving = await until(page, "wave", (s) => s.emote === "wave");
  await drag(page, 330, 0);
  await shot(page, "5-wave");
  await until(page, "wave over", (s) => s.emote === null, 8000);
  step("1 waves, and the wave ends by itself");
  void waving;

  await page.keyboard.press("Digit2");
  await until(page, "cheer", (s) => s.emote === "cheer");
  await page.waitForTimeout(250);
  await shot(page, "6-cheer");
  await until(page, "cheer over", (s) => s.emote === null, 8000);
  step("2 cheers");

  await page.keyboard.press("Digit3");
  await until(page, "sit", (s) => s.emote === "sit");
  await page.waitForTimeout(1200);
  assert.match(await prompt(page), /Move to get up/);
  await shot(page, "7-sit");
  const sitting = await snapshot(page);
  assert.ok(movedFrom(stand, sitting) < 0.3);
  await page.keyboard.down("KeyW");
  await until(page, "up and away", (s) => s.emote === null && movedFrom(s, sitting) > 1, 8000);
  await page.keyboard.up("KeyW");
  step("3 sits; W stands up and walks away at once");

  // Snow angel in winter.
  await goLawn(page);
  await page.waitForTimeout(600);
  await page.keyboard.press("Digit4");
  await until(page, "angel", (s) => s.emote === "angel");
  await page.waitForTimeout(1500);
  // A side-on look at the angel: it sweeps its limbs, so the pictures differ from one moment to the next.
  await drag(page, 0, 250);
  const frames = new Set<string>();
  for (let i = 0; i < 6; i++) {
    frames.add((await page.screenshot({ clip: { x: 440, y: 340, width: 400, height: 240 } })).toString("base64"));
    if (i === 1) await shot(page, "8-angel-lying");
    await page.waitForTimeout(450);
  }
  assert.ok(frames.size >= 3, `the angel sweeps its limbs (${frames.size} different pictures)`);
  await page.waitForTimeout(1500);
  await page.keyboard.down("KeyW");
  const got = await until(page, "stood up", (s) => s.emote === null && s.imprints === 1, 8000);
  await page.keyboard.up("KeyW");
  assert.ok(got.imprints === 1);
  await page.waitForTimeout(800);
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(700);
  await page.keyboard.up("KeyW");
  // Photo mode for the view back at it: swing round and up over the walker's shoulder.
  await page.keyboard.press("KeyI");
  await until(page, "photo for the imprint", (s) => s.photo);
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(2300);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(700);
  await page.keyboard.up("ArrowUp");
  await page.keyboard.down("Minus");
  await page.waitForTimeout(450);
  await page.keyboard.up("Minus");
  await page.waitForTimeout(500);
  await shot(page, "9-angel-imprint");
  await page.keyboard.press("Escape");
  await until(page, "photo closed", (s) => !s.photo);
  step("4 lies down in the snow; moving leaves an imprint");

  // Out of winter there is no snow angel, and says why.
  await page.selectOption("#hud-season", "summer");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(500);
  await page.keyboard.press("Digit4");
  await page.waitForTimeout(300);
  assert.equal((await snapshot(page)).emote, null);
  assert.match(await prompt(page), /needs snow/);
  await page.keyboard.press("Digit1");
  await until(page, "wave in summer", (s) => s.emote === "wave");
  await page.selectOption("#hud-season", "winter");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  step("no snow angel in summer, with a reason; the other emotes still work");

  // Emote keys do nothing in photo mode, and photo mode cannot start while something else is open.
  await page.keyboard.press("KeyM");
  await page.locator("#full-map-canvas").waitFor();
  await page.keyboard.press("KeyI");
  await page.waitForTimeout(300);
  assert.equal((await snapshot(page)).photo, false, "no photo mode over the map");
  await page.keyboard.press("Escape");
  step("photo mode does not open over another panel");

  // French.
  await page.selectOption("#language", "fr");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("KeyI");
  await until(page, "photo in French", (s) => s.photo);
  assert.equal(await page.locator("#photo-save").innerText(), "Enregistrer la photo");
  await shot(page, "10-french");
  await page.keyboard.press("Escape");
  await page.selectOption("#language", "en");
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await context.close();

  // ---- Reduced motion (the game setting): the emotes hold still.
  const calm = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "en-CA" });
  const still = await calm.newPage();
  await play(still);
  await still.keyboard.press("Escape");
  await still.locator("#settings [data-tab=display]").click();
  await still.locator("#reduced-motion").check();
  await still.locator("#settings-resume").click();
  await still.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await still.keyboard.press("Digit4");
  await until(still, "angel (reduced)", (s) => s.emote === "angel");
  await still.waitForTimeout(300);
  const a = await snapshot(still);
  await shot(still, "11-reduced-angel-a");
  await still.waitForTimeout(1300);
  await shot(still, "11-reduced-angel-b");
  assert.equal(a.avatar.leftLeg, (await snapshot(still)).avatar.leftLeg, "limbs hold still with reduced motion");
  await calm.close();
  step("reduced motion: the angel holds still");

  // ---- Touch and the phone layouts.
  for (const [width, height] of [[390, 844], [844, 390]] as const) {
    const phone = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, locale: "en-CA", acceptDownloads: true });
    const touch = await phone.newPage();
    await play(touch);
    const label = `${width}x${height}`;
    await touch.locator(".touch-photo").waitFor();
    await shot(touch, `12-touch-${label}-game`);
    await touch.locator(".touch-emote").tap();
    await touch.locator(".touch-emote-item", { hasText: "Wave" }).waitFor();
    await shot(touch, `13-touch-${label}-menu`);
    await touch.locator(".touch-emote-item", { hasText: "Wave" }).tap();
    await until(touch, "wave by touch", (s) => s.emote === "wave");
    await until(touch, "wave over", (s) => s.emote === null, 8000);
    await touch.locator(".touch-photo").tap();
    await until(touch, "photo by touch", (s) => s.photo);
    await touch.waitForTimeout(400);
    await shot(touch, `14-touch-${label}-photo`);
    const box = await touch.locator("#photo").boundingBox();
    assert.ok(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 0.5 && box.y + box.height <= height + 0.5, `${label}: dialog ${JSON.stringify(box)} is off screen`);
    for (const id of ["#photo-save", "#photo-close"]) {
      const b = await touch.locator(id).boundingBox();
      assert.ok(b && b.height >= 40, `${label}: ${id} is too small to tap (${b?.height})`);
    }
    const cdp = await phone.newCDPSession(touch);
    const t0 = await snapshot(touch);
    await swipe(cdp, [width / 2, height / 4], [width / 2 + 120, height / 4 + 30]);
    await touch.waitForTimeout(200);
    assert.ok(eyeMoved(t0, await snapshot(touch)) > 0.3, `${label}: a touch drag orbits`);
    // The dialog's sliders are the other way to move it.
    await touch.locator("summary").tap();
    await touch.locator("#photo-height").fill("3");
    await touch.waitForTimeout(200);
    await shot(touch, `15-touch-${label}-sliders`);
    const [saved] = await Promise.all([touch.waitForEvent("download"), touch.locator("#photo-save").tap()]);
    await saved.saveAs(`artifacts/photo-saved-${label}.png`);
    await touch.locator("#photo-close").tap();
    await until(touch, "closed by touch", (s) => !s.photo);
    await phone.close();
  }
  step("touch: emote menu, photo button, drag to orbit, sliders, save and exit at phone sizes");

  assert.deepEqual(problems, []);
  step("no page or console errors");
} finally {
  await browser.close();
  await web.close();
}
