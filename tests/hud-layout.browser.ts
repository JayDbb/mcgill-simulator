/**
 * HUD layout in the built game: no fixed HUD control may overlap another, on a phone in portrait,
 * a small phone, and a phone in landscape. Headless Chrome with touch emulation (a coarse pointer).
 * Run `npm run build && node tests/hud-layout.browser.ts`.
 * Every conditional touch button is un-hidden, so the worst case (all shown at once) is measured.
 */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";

const VIEWPORTS = [
  { name: "390x844", width: 390, height: 844 },
  { name: "360x640", width: 360, height: 640 },
  { name: "844x390", width: 844, height: 390 },
];

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });

interface Box { id: string; x: number; y: number; w: number; h: number; parent?: string }

/** Visible fixed HUD controls: buttons, links, inputs, plus the minimap, stick and status panels. */
async function hudBoxes(page: Page, riding: boolean): Promise<Box[]> {
  return page.evaluate((riding) => {
    // Foot mode has no bell; riding mode has no sled or snowball. The emote menu is a transient popup.
    for (const el of document.querySelectorAll<HTMLElement>("#touch-controls [hidden]")) {
      if (!el.closest(".touch-emote-menu")) el.hidden = false;
    }
    for (const el of document.querySelectorAll<HTMLElement>(riding ? ".touch-sled, .touch-snow" : ".touch-bell")) el.hidden = true;
    // The bike hint only shows while riding.
    const bike = document.querySelector<HTMLElement>("#hud-bike");
    if (bike) bike.hidden = !riding;
    const skip = ".touch-emote-menu, #title, #directory, #full-map, .sheet, #settings, #credits, #status, #title-progress";
    const fixed = (el: Element): boolean => {
      for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
        if (getComputedStyle(n).position === "fixed" || getComputedStyle(n).position === "absolute") return true;
      }
      return false;
    };
    const out: Box[] = [];
    const label = (el: Element): string => el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`;
    const picks = [...document.querySelectorAll<HTMLElement>("button, a[href], input, select, #minimap, .touch-stick, #credits-bar, #credits, #help, #hud-bike, [id^='hud-'], #whereis-open, #area-banner")];
    // De-duplicate (an element can match several selectors) and keep document order.
    picks.splice(0, picks.length, ...new Set(picks));
    for (const el of picks) {
      if (el.closest(skip) || !fixed(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      if (el.closest("[hidden]")) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      out.push({ id: label(el), x: r.x, y: r.y, w: r.width, h: r.height, parent: picks.filter((p) => p !== el && p.contains(el)).map(label).join("|") });
    }
    return out;
  }, riding);
}

function overlaps(boxes: Box[]): string[] {
  const found: string[] = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!, b = boxes[j]!;
      if ((a.parent ?? "").split("|").includes(b.id) || (b.parent ?? "").split("|").includes(a.id)) continue;
      const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (w > 1 && h > 1) found.push(`${a.id} x ${b.id}: ${w.toFixed(0)}x${h.toFixed(0)} px`);
    }
  }
  return found;
}

const problems: string[] = [];
try {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => !(document.querySelector("#play") as HTMLButtonElement | null)?.disabled, null, { timeout: 90_000 });
    await page.locator("#play").tap();
    await page.waitForFunction(() => document.body.classList.contains("touch-hud"), null, { timeout: 30_000 });
    await page.waitForTimeout(1500);
    for (const riding of [false, true]) {
      const boxes = await hudBoxes(page, riding);
      if (process.env.HUD_DUMP) for (const b of boxes) console.log(`  ${vp.name} ${riding ? "ride" : "foot"} ${b.id} ${b.x.toFixed(0)},${b.y.toFixed(0)} ${b.w.toFixed(0)}x${b.h.toFixed(0)}`);
      const found = overlaps(boxes);
      const mode = riding ? "riding" : "on foot";
      console.log(`${found.length === 0 ? "ok  " : "FAIL"} ${vp.name} ${mode}: ${boxes.length} HUD controls checked`);
      for (const f of found) problems.push(`${vp.name} ${mode}: ${f}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
  await web.close();
}
for (const p of problems) console.error(`overlap ${p}`);
assert.equal(problems.length, 0, `${problems.length} HUD overlap(s)`);
