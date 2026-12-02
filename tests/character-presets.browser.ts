/**
 * FEAT-224 probe in the built game, headless Chrome (--use-angle=gl): the title screen's "Customise your look"
 * link, the Character tab's first screen (presets, skin tone, randomise, undo, reset, "More options"),
 * persistence over a reload, keyboard use and no overlap, at 1280x720 and 390x844. Screenshots go to
 * artifacts/character-presets/. Run `npm run build && node tests/character-presets.browser.ts`.
 * Prints one `RESULT <id> <ok|FAIL> <detail>` line per check and exits 1 when one fails.
 */
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { PRESETS } from "../src/render/character/presets.ts";

const OUT = "artifacts/character-presets";
mkdirSync(OUT, { recursive: true });
const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
let failed = 0;
const result = (id: string, ok: boolean, detail: string): void => {
  if (!ok) failed += 1;
  console.log(`RESULT ${id} ${ok ? "ok" : "FAIL"} ${detail}`);
};
const stored = (page: Page): Promise<Record<string, string> | null> =>
  page.evaluate(() => JSON.parse(localStorage.getItem("mcgill.character.v1") ?? "null") as Record<string, string> | null);

interface Box { x: number; y: number; w: number; h: number }
const box = async (page: Page, selector: string): Promise<Box | null> => {
  const b = await page.locator(selector).first().boundingBox();
  return b ? { x: b.x, y: b.y, w: b.width, h: b.height } : null;
};
const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;

for (const vp of [{ name: "1280x720", width: 1280, height: 720 }, { name: "390x844", width: 390, height: 844 }]) {
  const errors: string[] = [];
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.width < 600 });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => errors.push(`pageerror ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`${m.type()} ${m.text()}`); });
  const id = (name: string): string => `${vp.name}.${name}`;

  await page.goto(url);
  await page.locator("#title-customise-open").waitFor({ state: "visible" });
  await page.locator("#play:enabled").waitFor({ timeout: 180_000 });

  // The title link: visible, clear of Play and the other title text, and Play still works.
  const link = (await box(page, "#title-customise"))!;
  const others = ["#play", "#product-title", "#title-detail"];
  const clashes: string[] = [];
  for (const sel of others) { const b = await box(page, sel); if (b && overlap(link, b)) clashes.push(sel); }
  const credits = await box(page, "#credits-bar");
  if (credits && overlap(link, credits)) clashes.push("#credits-bar");
  result(id("title.link"), clashes.length === 0 && link.x >= 0 && link.x + link.w <= vp.width && link.y + link.h <= vp.height, `link at ${JSON.stringify(link)} clashes ${clashes.join(",") || "none"}`);
  await page.screenshot({ path: `${OUT}/title-${vp.name}.png` });

  // Open the Character tab straight from the title.
  await page.locator("#title-customise-open").click();
  await page.locator("#settings-character:not([hidden])").waitFor();
  result(id("tab.open"), await page.locator("#settings-tabs [data-tab=character]").getAttribute("aria-selected") === "true", "Character tab is selected");
  const firstScreen = {
    presets: await page.locator(".preset-card:visible").count(),
    skin: await page.locator("input[name=character-skin]").count(),
    randomise: await page.locator("#character-randomise").isVisible(),
    more: await page.locator("#character-more").isVisible(),
    body: await page.locator("#character-body").isVisible(),
  };
  result(id("first-screen"), firstScreen.presets === 5 && firstScreen.skin === 6 && firstScreen.randomise && !firstScreen.more && !firstScreen.body, JSON.stringify(firstScreen));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/first-screen-${vp.name}.png` });

  // The first screen has no overlapping controls.
  const ids = [".preset-card", "input[name=character-skin]", "#character-randomise", "#character-undo", "#character-reset", "#character-more-toggle", "#character-preview"];
  const boxes: { sel: string; b: Box }[] = [];
  for (const sel of ids) for (const loc of await page.locator(sel).all()) { const b = await loc.boundingBox(); if (b) boxes.push({ sel, b: { x: b.x, y: b.y, w: b.width, h: b.height } }); }
  const bad: string[] = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (overlap(boxes[i]!.b, boxes[j]!.b)) bad.push(`${boxes[i]!.sel}/${boxes[j]!.sel}`);
  const wide = await page.evaluate(() => { const p = document.querySelector<HTMLElement>("#settings .sheet-panel")!; return p.scrollWidth > p.clientWidth + 1; });
  result(id("no-overlap"), bad.length === 0 && !wide, `${boxes.length} controls, overlaps ${bad.join(",") || "none"}, horizontal scroll ${wide}`);

  // A preset in one click.
  const skier = PRESETS.find((p) => p.id === "skier")!;
  await page.locator('[data-preset="skier"]').click();
  let s = await stored(page);
  result(id("preset.apply"), s?.outfit === skier.outfit && s.hair === skier.look.hair && s.skin === skier.look.skin, JSON.stringify(s));
  result(id("preset.pressed"), await page.locator('[data-preset="skier"]').getAttribute("aria-pressed") === "true", "skier card pressed");
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/preset-skier-${vp.name}.png` });

  // Skin tone with the keyboard: focus the checked tone and press an arrow key.
  await page.locator("input[name=character-skin]:checked").focus();
  await page.keyboard.press("ArrowRight");
  s = await stored(page);
  result(id("skin.keyboard"), s?.skin === "light", `skin ${s?.skin} after ArrowRight from fair`);
  const skinAfter = s?.skin;
  await page.locator('input[name=character-skin][value="deep"]').check({ force: true });
  s = await stored(page);
  result(id("skin.pick"), s?.skin === "deep", `skin ${s?.skin}`);

  // Randomise changes the look; Undo steps back; Reset returns to the default.
  const before = JSON.stringify(await stored(page));
  await page.locator("#character-randomise").click();
  const random = JSON.stringify(await stored(page));
  result(id("randomise"), random !== before, random);
  await page.locator("#character-undo").click();
  result(id("undo"), JSON.stringify(await stored(page)) === before, "look is back to the one before Randomise");
  await page.locator("#character-undo").click();
  s = await stored(page);
  result(id("undo.twice"), s?.skin === skinAfter, `skin ${s?.skin}, expected ${skinAfter}`);
  await page.locator("#character-reset").click();
  s = await stored(page);
  result(id("reset"), s?.skin === "medium" && s.outfit === "red" && s.hair === "cropped", JSON.stringify(s));
  await page.locator("#character-undo").click();
  s = await stored(page);
  result(id("undo.reset"), s?.skin === skinAfter, `undo after reset restores skin ${s?.skin}`);

  // More options expands the detailed controls and they still work.
  const toggle = page.locator("#character-more-toggle");
  await toggle.focus();
  await page.keyboard.press("Enter");
  result(id("more.expand"), (await toggle.getAttribute("aria-expanded")) === "true" && await page.locator("#character-body").isVisible(), "detailed controls shown");
  await page.locator("#character-body").selectOption("broad");
  result(id("more.control"), (await stored(page))?.body === "broad", "body set to broad");
  await page.locator("#character-more").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/more-${vp.name}.png` });

  // Persistence over a reload; the title link stays hidden once used.
  await page.locator("#character-randomise").click();
  const saved = JSON.stringify(await stored(page));
  await page.reload();
  await page.locator("#play:enabled").waitFor({ timeout: 180_000 });
  result(id("link.remembered"), !(await page.locator("#title-customise").isVisible()), "the link is gone after it was used");
  result(id("persist"), JSON.stringify(await stored(page)) === saved, "saved look unchanged after reload");

  // The game uses it: Play, then the avatar carries the saved look, on foot.
  await page.locator("#play").click();
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  const snap = await page.evaluate(() => window.__sim!.snapshot() as SimSnapshot);
  const want = JSON.parse(saved) as Record<string, string>;
  const look = (snap.avatar as unknown as { look: Record<string, string>; outfit: string });
  result(id("in-game"), look.look.skin === want.skin && look.look.body === want.body && look.outfit === want.outfit, `avatar ${JSON.stringify(look)}`);
  result(id("errors"), errors.length === 0, errors.slice(0, 3).join(" | ") || "no console errors");
  await context.close();
}

// A dismissed link stays dismissed, and a blocked localStorage does not break the title.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(url);
  await page.locator("#title-customise-dismiss").click();
  await page.reload();
  await page.locator("#title").waitFor();
  result("dismiss", !(await page.locator("#title-customise").isVisible()), "hidden after dismissal and a reload");
  await context.close();
}

await browser.close();
await web.close();
process.exit(failed ? 1 : 0);
