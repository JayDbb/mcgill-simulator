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

interface Box { id: string; x: number; y: number; w: number; h: number; path: string }

type Mode = "foot" | "riding" | "sledding";

/**
 * EVERY visible HUD box, found by scanning the page, not from a hand-written list: each element whose computed
 * position is fixed or absolute, plus every control (button, link, input, select, summary) inside one. Left out:
 * the full-screen canvas and any element that covers the screen (overlay layers), elements nobody can see (hidden,
 * display none, visibility hidden, opacity 0, under 2 px), and modal dialogs (they sit on a backdrop by design;
 * `within` collects the inside of one instead). Containment in the viewport is checked for every box.
 */
async function collectBoxes(page: Page, within?: string): Promise<Box[]> {
  return page.evaluate((within) => {
    const vw = window.innerWidth, vh = window.innerHeight;
    const modal = ".sheet, #title, #directory, #full-map, #settings, #credits, #status, #title-progress, [role='dialog']";
    const label = (el: Element): string => el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`;
    const shown = (el: Element): boolean => {
      for (let n: Element | null = el; n; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.01 || (n as HTMLElement).hidden) return false;
      }
      // The body of a closed <details> is not shown, though it may still report a box.
      for (let n: Element | null = el.parentElement; n; n = n.parentElement) {
        if (n instanceof HTMLDetailsElement && !n.open && !el.closest("summary")) return false;
      }
      return el.getClientRects().length > 0;
    };
    const root: ParentNode = within ? document.querySelector(within)! : document.body;
    const controls = "button, a[href], input, select, textarea, summary";
    const out: Box[] = [];
    const seen = new Set<Element>();
    const isPositioned = (el: Element): boolean => { const p = getComputedStyle(el).position; return p === "fixed" || p === "absolute"; };
    /** A transparent layer that lets taps through (pointer-events none) and paints nothing: only its children count. */
    const wrapper = (el: Element): boolean => {
      const cs = getComputedStyle(el);
      const paints = cs.backgroundColor !== "rgba(0, 0, 0, 0)" || cs.backgroundImage !== "none" || parseFloat(cs.borderTopWidth) > 0 || cs.boxShadow !== "none";
      const text = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() !== "");
      return cs.pointerEvents === "none" && !paints && !text;
    };
    const inPositioned = (el: Element): boolean => {
      for (let n: Element | null = el.parentElement; n && n !== document.body; n = n.parentElement) if (isPositioned(n)) return true;
      return false;
    };
    for (const el of [...root.querySelectorAll<HTMLElement>("*"), ...(within ? [root as HTMLElement] : [])]) {
      if (seen.has(el) || el.tagName === "CANVAS" || el.id === "view") continue;
      if (!within && el.closest(modal)) continue;
      // Content that scrolls inside its panel (a long dialog on a short screen) is reached by scrolling; the panel is what must fit.
      let scrolled = false;
      for (let n: Element | null = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const o = getComputedStyle(n).overflowY;
        if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight + 1) { scrolled = true; break; }
      }
      if (scrolled) continue;
      // HUD element: fixed or absolute; a control in one; or a panel that is the child of a transparent wrapper.
      const parent = el.parentElement;
      const take = isPositioned(el) || (el.matches(controls) && (within || inPositioned(el)))
        || (!!parent && parent !== document.body && isPositioned(parent) && wrapper(parent) && !wrapper(el));
      if (!take || !shown(el) || (wrapper(el) && !el.matches(controls))) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      // A layer that covers the screen is an overlay, not a HUD element.
      if (r.width * r.height >= 0.85 * vw * vh && !within) continue;
      seen.add(el);
      const names: string[] = [];
      for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) names.push(label(n));
      out.push({ id: label(el), x: r.x, y: r.y, w: r.width, h: r.height, path: names.join("<") });
    }
    return out;
  }, within ?? null);
}

/** Boxes outside the viewport, in the same words as an overlap. */
function outside(boxes: Box[], vw: number, vh: number): string[] {
  return boxes.filter((b) => b.x < -0.5 || b.y < -0.5 || b.x + b.w > vw + 0.5 || b.y + b.h > vh + 0.5)
    .map((b) => `${b.id} outside the viewport (${b.x.toFixed(0)},${b.y.toFixed(0)} ${b.w.toFixed(0)}x${b.h.toFixed(0)})`);
}

async function hudBoxes(page: Page, mode: Mode): Promise<Box[]> {
  await page.evaluate(async (mode) => {
    const riding = mode === "riding";
    // Foot mode has no bell; riding mode has no sled or snowball. The emote menu is a transient popup.
    for (const el of document.querySelectorAll<HTMLElement>("#touch-controls [hidden]")) {
      if (!el.closest(".touch-emote-menu")) el.hidden = false;
    }
    // Sledding keeps the winter buttons and the bike hint too: the widest set of controls.
    const hide = mode === "sledding" ? ".touch-bell" : riding ? ".touch-sled, .touch-snow" : ".touch-bell";
    for (const el of document.querySelectorAll<HTMLElement>(hide)) el.hidden = true;
    const bike = document.querySelector<HTMLElement>("#hud-bike");
    if (bike) bike.hidden = mode === "foot";
    // The dock lays out in a microtask after the buttons change.
    await Promise.resolve();
  }, mode);
  return collectBoxes(page);
}

/** Ten more contextual touch buttons at once (tennis, skiing, bike and so on): the layout must still hold. */
async function addContextButtons(page: Page, n: number): Promise<void> {
  await page.evaluate(async (n) => {
    const dock = document.querySelector("#touch-dock") ?? document.querySelector("#touch-controls")!;
    for (let i = 0; i < n; i++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "touch-btn touch-fake";
      b.textContent = `F${i}`;
      dock.append(b);
    }
    await Promise.resolve();
  }, n);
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
  const nested = (a: Box, b: Box): boolean => a.path.split("<").slice(1).includes(b.id) || b.path.split("<").slice(1).includes(a.id);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!, b = boxes[j]!;
      if (nested(a, b)) continue;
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
      const found = [...overlaps(boxes), ...outside(boxes, vp.width, vp.height), ...extra];
      console.log(`${found.length === 0 ? "ok  " : "FAIL"} ${vp.name} ${label}: ${boxes.length} HUD boxes checked`);
      for (const f of found) problems.push(`${vp.name} ${label}: ${f}`);
    };
    const key = (k: string): Promise<void> => page.keyboard.press(k);
    const blur = (): Promise<void> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const modes: Mode[] = ["foot", "riding", "sledding"];
    // The real state with the game's own buttons, before any are forced on.
    report("on foot (real buttons)", await collectBoxes(page));
    for (const mode of modes) report(mode, await hudBoxes(page, mode));
    // Many contextual buttons at once (tennis, skiing, sled, bike ...): ten extra ones.
    await addContextButtons(page, 10);
    for (const mode of modes) report(`${mode} + 10 extra contextual buttons`, await hudBoxes(page, mode));
    await page.evaluate(() => document.querySelectorAll(".touch-fake").forEach((e) => e.remove()));
    // The emote list open (it opens left of the dock).
    await page.waitForTimeout(300);
    await page.locator(".touch-emote").tap();
    await page.waitForFunction(() => !document.querySelector<HTMLElement>(".touch-emote-menu")?.hidden);
    report("emote list open", await collectBoxes(page));
    await page.locator(".touch-emote").tap();
    // Free flight: the game's own state, with its touch buttons.
    await blur();
    await key("Digit5");
    await page.waitForFunction(() => window.__flight?.state() != null, null, { timeout: 30_000 });
    await page.waitForTimeout(800);
    report("flying", await collectBoxes(page));
    await key("Escape");
    await page.waitForFunction(() => window.__flight?.state() == null, null, { timeout: 30_000 });
    // Escape also opens Settings in the game's usual way; close it so control returns.
    await page.waitForTimeout(400);
    if (await page.evaluate(() => !!document.querySelector<HTMLElement>("#settings:not([hidden])"))) await key("Escape");
    // Photo mode open.
    await page.waitForFunction(() => !document.querySelector<HTMLElement>(".touch-photo")?.hidden, null, { timeout: 30_000 });
    await page.waitForTimeout(300);
    await page.locator(".touch-photo").tap();
    await page.waitForFunction(() => document.body.classList.contains("photo-mode"), null, { timeout: 10_000 });
    report("photo mode open", [...(await collectBoxes(page)), ...(await collectBoxes(page, ".photo-panel"))]);
    await key("Escape");
    await page.waitForFunction(() => !document.body.classList.contains("photo-mode"), null, { timeout: 10_000 });
    // The quick menu open: its own dialog is measured.
    await page.waitForTimeout(400);
    if (await page.evaluate(() => !!document.querySelector<HTMLElement>("#settings:not([hidden])"))) await key("Escape");
    await page.waitForTimeout(1500);
    await page.locator(".touch-menu").tap();
    await page.waitForFunction(() => !document.querySelector<HTMLElement>("#features-menu")?.hidden);
    report("quick menu open", await collectBoxes(page, "#features-dialog"));
    await key("Escape");
    await page.waitForTimeout(300);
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
  for (const p of problems) console.error(`overlap ${p}`);
  await browser.close();
  await web.close();
}
assert.equal(problems.length, 0, `${problems.length} HUD overlap(s)`);
