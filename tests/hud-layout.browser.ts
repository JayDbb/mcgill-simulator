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
type Mode = "foot" | "riding" | "sledding";

async function hudBoxes(page: Page, mode: Mode): Promise<Box[]> {
  return page.evaluate((mode) => {
    const riding = mode === "riding";
    // Foot mode has no bell; riding mode has no sled or snowball. The emote menu is a transient popup.
    for (const el of document.querySelectorAll<HTMLElement>("#touch-controls [hidden]")) {
      if (!el.closest(".touch-emote-menu")) el.hidden = false;
    }
    // Sledding keeps the winter buttons and the bike hint too: the widest set of controls.
    const hide = mode === "sledding" ? ".touch-bell" : riding ? ".touch-sled, .touch-snow" : ".touch-bell";
    for (const el of document.querySelectorAll<HTMLElement>(hide)) el.hidden = true;
    // The bike hint only shows while riding.
    const bike = document.querySelector<HTMLElement>("#hud-bike");
    if (bike) bike.hidden = mode === "foot";
    const skip = ".touch-emote-menu, #title, #directory, #full-map, .sheet, #settings, #credits, #status, #title-progress";
    const fixed = (el: Element): boolean => {
      for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
        if (getComputedStyle(n).position === "fixed" || getComputedStyle(n).position === "absolute") return true;
      }
      return false;
    };
    const out: Box[] = [];
    const label = (el: Element): string => el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`;
    const picks = [...document.querySelectorAll<HTMLElement>("button, a[href], input, select, #minimap, .touch-stick, #credits-bar, #credits, #help, #hud-bike, [id^='hud-'], #whereis-open, #whereis-round, #area-banner")];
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
  }, mode);
}

/** Round panel controls must sit inside the screen and be the topmost element at their centre (reachable by tap). */
async function reachProblems(page: Page, ids: string[]): Promise<string[]> {
  return page.evaluate((ids) => {
    const out: string[] = [];
    const vw = window.innerWidth, vh = window.innerHeight;
    for (const id of ids) {
      const el = document.querySelector<HTMLElement>(id);
      if (!el || el.hidden || el.getClientRects().length === 0) { out.push(`${id} not shown`); continue; }
      el.scrollIntoView({ block: "nearest" }); // inside the panel's own scroll area only
      const r = el.getBoundingClientRect();
      if (r.left < -0.5 || r.top < -0.5 || r.right > vw + 0.5 || r.bottom > vh + 0.5) out.push(`${id} outside the screen (${r.x.toFixed(0)},${r.y.toFixed(0)} ${r.width.toFixed(0)}x${r.height.toFixed(0)})`);
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!top || !(el === top || el.contains(top))) out.push(`${id} covered by ${top ? (top.id ? "#" + top.id : top.tagName.toLowerCase() + "." + top.className) : "nothing"}`);
    }
    return out;
  }, ids);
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
  for (const vp of VIEWPORTS.filter((v) => !process.env.HUD_VP || v.name === process.env.HUD_VP)) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => !(document.querySelector("#play") as HTMLButtonElement | null)?.disabled, null, { timeout: 90_000 });
    await page.locator("#play").tap();
    await page.waitForFunction(() => document.body.classList.contains("touch-hud"), null, { timeout: 30_000 });
    await page.waitForTimeout(1500);
    const report = (label: string, boxes: Box[], extra: string[] = []): void => {
      if (process.env.HUD_DUMP) for (const b of boxes) console.log(`  ${vp.name} ${label} ${b.id} ${b.x.toFixed(0)},${b.y.toFixed(0)} ${b.w.toFixed(0)}x${b.h.toFixed(0)}`);
      const found = [...overlaps(boxes), ...extra];
      console.log(`${found.length === 0 ? "ok  " : "FAIL"} ${vp.name} ${label}: ${boxes.length} HUD controls checked`);
      for (const f of found) problems.push(`${vp.name} ${label}: ${f}`);
    };
    const modes: Mode[] = ["foot", "riding", "sledding"];
    for (const mode of modes) report(mode, await hudBoxes(page, mode));
    // A "Where on campus?" round: the panel with the clue picture, then with the hint, then the answer.
    await page.locator("#whereis-open").tap();
    await page.locator("#whereis-start").tap();
    await page.waitForFunction(() => !document.querySelector<HTMLElement>("#whereis-round")?.hidden, null, { timeout: 30_000 });
    assert.ok(await page.evaluate(() => !document.querySelector<HTMLElement>("#whereis-clue")?.hidden), "the clue picture is shown");
    const round = ["#whereis-round", "#whereis-guess", "#whereis-hint-button", "#whereis-skip", "#whereis-quit"];
    for (const mode of modes) report(`${mode} + round (picture)`, await hudBoxes(page, mode), await reachProblems(page, round));
    await page.locator("#whereis-hint-button").tap();
    const withHint = ["#whereis-round", "#whereis-guess", "#whereis-hint", "#whereis-skip", "#whereis-quit"];
    for (const mode of modes) report(`${mode} + round (hint)`, await hudBoxes(page, mode), await reachProblems(page, withHint));
    await page.locator("#whereis-guess").tap();
    await page.waitForFunction(() => !!document.querySelector("#whereis-next"), null, { timeout: 10_000 });
    const reveal = await reachProblems(page, ["#whereis-dialog", "#whereis-next", "#whereis-quit-dialog"]);
    const roundHidden = await page.evaluate(() => document.querySelector<HTMLElement>("#whereis-round")?.hidden === true);
    report("reveal", [], [...reveal, ...(roundHidden ? [] : ["#whereis-round still shown under the reveal"])]);
    await context.close();
  }
} finally {
  await browser.close();
  await web.close();
}
for (const p of problems) console.error(`overlap ${p}`);
assert.equal(problems.length, 0, `${problems.length} HUD overlap(s)`);
