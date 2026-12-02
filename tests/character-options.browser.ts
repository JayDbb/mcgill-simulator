/**
 * FEAT-205.2 probe in the built game, headless Chrome (--use-angle=gl): every body, top, hair, colour and
 * headwear option in the Character tab's live preview, on foot and on the bike, with screenshots.
 * Run `npm run build && node tests/character-options.browser.ts`. Screenshots go to artifacts/character-options/.
 * Prints one `RESULT <id> <ok|FAIL> <detail>` line per check; it never fails the process.
 */
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { LOOK_CHOICES, LOOK_KEYS, DEFAULT_LOOK } from "../src/render/character/look.ts";

const OUT = "artifacts/character-options";
mkdirSync(OUT, { recursive: true });
const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const errors: string[] = [];
const result = (id: string, ok: boolean, detail: string): void => console.log(`RESULT ${id} ${ok ? "ok" : "FAIL"} ${detail}`);
const snap = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(60_000);
page.on("pageerror", (e) => errors.push(`pageerror ${e.message}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`${m.type()} ${m.text()}`); });
await page.goto(url);
await page.locator("#play:enabled").click({ timeout: 180_000 });
await page.locator("#minimap").waitFor();
await page.waitForTimeout(1500);
await page.evaluate(() => window.__sim!.place(-87, -84, 0));
await page.waitForTimeout(800);

const open = async (): Promise<void> => {
  await page.keyboard.press("Escape");
  await page.locator("#settings-tabs [data-tab=character]").click();
  // FEAT-224: the detailed controls sit behind "More options".
  if (await page.locator("#character-more").isHidden()) await page.locator("#character-more-toggle").click();
};
const close = async (): Promise<void> => {
  await page.locator("#settings-resume").click();
  await page.waitForTimeout(700);
};
const choose = async (key: string, value: string): Promise<void> => {
  await open();
  if (key === "skin") await page.locator(`input[name=character-skin][value="${value}"]`).check({ force: true });
  else await page.locator(`#character-${key}`).selectOption(value);
  await page.waitForTimeout(250);
};
const previewShot = (name: string): Promise<Buffer> => page.locator("#character-preview").screenshot({ path: `${OUT}/${name}.png` });
const gameShot = (name: string): Promise<Buffer> => page.screenshot({ path: `${OUT}/${name}.png`, clip: { x: 440, y: 160, width: 400, height: 400 } });

// The preview exists, is drawn while the tab shows and stops when it hides.
await open();
await page.waitForTimeout(600);
const canvases = await page.locator("#settings-character canvas").count();
result("preview.canvas", canvases === 1, `canvases in the Character tab ${canvases}`);
const preview1 = await page.locator("#character-preview").evaluate((c: HTMLCanvasElement) => c.width + "x" + c.height);
result("preview.size", preview1 === "96x120", `drawing buffer ${preview1}`);
const note = await page.locator("#settings-character .settings-note").innerText();
result("note.text", !/render hook/i.test(note), `note "${note}"`);
await previewShot("preview-default");
const frames = (): Promise<number> => page.locator("#character-preview").evaluate((c: HTMLCanvasElement) => Number(c.dataset.frames ?? 0));
await page.locator("#settings-tabs [data-tab=character]").click();
await page.waitForTimeout(500);
const shownA = await frames();
await page.waitForTimeout(2000);
const shownB = await frames();
result("preview.turns-when-shown", shownB - shownA >= 3, `frames drawn in 2 s with the tab showing ${shownB - shownA} (about 20 a second on a real GPU)`);
await page.locator("#settings-tabs [data-tab=display]").click();
await page.waitForTimeout(100);
const hiddenA = await frames();
await page.waitForTimeout(800);
const hiddenB = await frames();
result("preview.paused-when-hidden", hiddenA === hiddenB, `frames drawn in 800 ms with the tab hidden ${hiddenB - hiddenA}`);
await page.locator("#settings-tabs [data-tab=character]").click();
await page.waitForTimeout(400);

// Context loss and restore on the preview's own canvas.
const lostOk = await page.evaluate(async () => {
  const canvas = document.getElementById("character-preview") as HTMLCanvasElement;
  const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
  const ext = gl?.getExtension("WEBGL_lose_context");
  if (!gl || !ext) return "no extension";
  ext.loseContext();
  await new Promise((r) => setTimeout(r, 200));
  const lost = gl.isContextLost();
  ext.restoreContext();
  await new Promise((r) => setTimeout(r, 600));
  return `lost ${lost} restored ${!gl.isContextLost()}`;
});
await page.waitForTimeout(500);
const framesAfter = await frames();
result("preview.context-restore", lostOk === "lost true restored true" && framesAfter > hiddenB, lostOk + " frames " + framesAfter);
await close();
if (process.argv[2] === "quick") { await browser.close(); await web.close(); process.exit(0); }

const base = await snap(page);
result("avatar.default", base.avatar.meshes.length === 2, `meshes ${base.avatar.meshes.join(",")} draw calls ${base.drawCalls}`);

const variants = LOOK_KEYS.flatMap((key) => (LOOK_CHOICES[key] as readonly string[]).map((value) => ({ key, value })));
// Another outfit too.
await choose("outfit", "slate"); await previewShot("preview-outfit-slate"); await close(); await gameShot("foot-outfit-slate");
await choose("outfit", "forest"); await previewShot("preview-outfit-forest"); await close(); await gameShot("foot-outfit-forest");
await choose("outfit", "red"); await close();

let worst = 0;
for (const { key, value } of variants) {
  await choose(key, value);
  await previewShot(`preview-${key}-${value}`);
  await close();
  await gameShot(`foot-${key}-${value}`);
  const s = await snap(page);
  worst = Math.max(worst, s.drawCalls - base.drawCalls);
  if (JSON.stringify(s.avatar.look[key as keyof typeof DEFAULT_LOOK]) !== JSON.stringify(value)) result(`foot.${key}.${value}`, false, `avatar look ${JSON.stringify(s.avatar.look)}`);
  await choose(key, DEFAULT_LOOK[key as keyof typeof DEFAULT_LOOK]);
  await close();
}
result("foot.options", true, `${variants.length} options drawn on foot; worst draw-call change ${worst}`);
result("draw-calls", worst <= 1, `largest rise over the default avatar ${worst} (limit 1)`);

// On the bike.
await page.keyboard.press("KeyB");
await page.waitForTimeout(3500);
await page.keyboard.press("KeyE");
await page.waitForTimeout(1000);
const mounted = (await snap(page)).mounted;
result("bike.mounted", mounted, `mounted ${mounted}`);
await gameShot("bike-default");
for (const { key, value } of variants) {
  await choose(key, value);
  await close();
  await gameShot(`bike-${key}-${value}`);
  await choose(key, DEFAULT_LOOK[key as keyof typeof DEFAULT_LOOK]);
  await close();
}
const onBike = await snap(page);
result("bike.options", onBike.mounted && onBike.avatar.clip === "bike", `after ${variants.length} changes: mounted ${onBike.mounted}, clip ${onBike.avatar.clip}, draw calls ${onBike.drawCalls} (default ${base.drawCalls})`);

// Persistence, reset, look code.
await choose("hair", "curly");
await page.locator("#character-top").selectOption("vest");
await page.locator("#character-hat").selectOption("bare");
const code = await page.locator("#character-look").inputValue();
result("code.new-form", code.startsWith("c2."), code);
await page.reload();
await page.locator("#play:enabled").click({ timeout: 180_000 });
await page.waitForTimeout(1500);
await open();
const kept = await page.locator("#character-hair").inputValue();
result("persist.reload", kept === "curly", `hair after reload ${kept}`);
await page.locator("#character-look").fill("c.teal.Old");
await page.locator("#character-apply").click();
const old = await page.evaluate(() => [...document.querySelectorAll("#settings-character select")].map((e) => (e as HTMLSelectElement).value).join(","));
result("code.old-still-works", /teal/.test(old) && /parka/.test(old), `selects ${old}`);
await page.locator("#character-reset").click();
const reset = await page.evaluate(() => [...document.querySelectorAll("#settings-character select")].map((e) => (e as HTMLSelectElement).value).join(","));
result("reset", /^red,regular,parka,cropped,brown,navy,toque$/.test(reset), reset);
await page.setViewportSize({ width: 390, height: 780 });
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/tab-phone.png` });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
result("layout.phone", !overflow, `horizontal overflow ${overflow}`);
result("console", errors.length === 0, errors.slice(0, 3).join(" | ") || "no page errors");
await browser.close();
await web.close();
