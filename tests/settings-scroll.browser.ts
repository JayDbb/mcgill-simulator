/**
 * The Settings panel must scroll: every Controls row is reachable by wheel, click and Tab at desktop, small laptop and phone sizes.
 * Run `npm run build && node tests/settings-scroll.browser.ts`. Headless Chrome, software-friendly GL flags.
 */
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";

const VIEWPORTS = [
  { name: "1280x720", width: 1280, height: 720, touch: false },
  { name: "1024x600", width: 1024, height: 600, touch: false },
  { name: "390x844", width: 390, height: 844, touch: true },
  { name: "844x390 landscape", width: 844, height: 390, touch: true },
];

const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });

async function inView(page: Page, selector: string): Promise<boolean> {
  return page.locator(selector).first().evaluate((el) => {
    const r = el.getBoundingClientRect();
    const panel = el.closest(".settings-panel")!.getBoundingClientRect();
    return r.top >= panel.top - 1 && r.bottom <= panel.bottom + 1 && r.top >= 0 && r.bottom <= innerHeight;
  });
}

try {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: vp.touch, isMobile: vp.touch });
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => !(document.querySelector("#play") as HTMLButtonElement | null)?.disabled, null, { timeout: 90_000 });
    await page.locator("#play").click();
    await page.locator("#minimap").waitFor();
    // The first seconds after Play are a spawn transition in which the button is inert: click until the sheet opens.
    await page.waitForFunction(() => {
      if (document.querySelector<HTMLElement>("#settings")!.hidden) document.querySelector<HTMLButtonElement>("#settings-open")!.click();
      return !document.querySelector<HTMLElement>("#settings")!.hidden;
    }, null, { timeout: 30_000, polling: 250 });
    await page.locator("#settings-controls").waitFor();

    const panel = page.locator(".settings-panel");
    const box = (await panel.boundingBox())!;
    assert.ok(box.y >= 0 && box.y + box.height <= vp.height + 1, `${vp.name}: panel ${box.height}px must fit the ${vp.height}px viewport`);
    assert.ok(await panel.evaluate((el) => el.scrollHeight > el.clientHeight), `${vp.name}: test needs overflowing content`);
    assert.ok(await panel.evaluate((el) => ["auto", "scroll"].includes(getComputedStyle(el).overflowY)), `${vp.name}: panel must scroll`);

    const rows = page.locator("#key-binding-list button");
    const count = await rows.count();
    const last = rows.nth(count - 1);
    const lastAction = await last.getAttribute("data-action");
    await panel.hover();
    await page.mouse.wheel(0, 4000);
    await page.waitForTimeout(150);
    assert.ok(await panel.evaluate((el) => el.scrollTop > 0), `${vp.name}: wheel must scroll the panel`);
    // The close button stays reachable at any scroll offset.
    assert.ok(await inView(page, "#settings-resume"), `${vp.name}: Resume stays in view while scrolled`);
    assert.ok(await inView(page, `#key-binding-list button[data-action="${lastAction}"]`), `${vp.name}: last row visible after scrolling`);

    // Click the last row, rebind it, see the result.
    await last.click();
    await page.keyboard.press("KeyU");
    const shown = page.locator(`#key-binding-list button[data-action="${lastAction}"] span`).nth(1);
    assert.equal((await shown.textContent())?.trim(), "KeyU", `${vp.name}: ${lastAction} rebound to KeyU`);

    // KeyU belonged to "Share this place": the panel says who lost it, and focus stays on the edited row.
    assert.match((await page.locator("#key-binding-status").textContent()) ?? "", /Share this place/, `${vp.name}: lost key is announced`);
    assert.equal(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.action), lastAction, `${vp.name}: focus returns to the edited row`);

    // Tab through every control of the panel; each key row is reached and visible when focused.
    await panel.evaluate((el) => { el.scrollTop = 0; });
    await page.locator("#settings-resume").focus();
    const seen = new Set<string>();
    for (let i = 0; i < 120; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const r = el.getBoundingClientRect();
        const p = document.querySelector(".settings-panel")!.getBoundingClientRect();
        return { inside: !!el.closest(".settings-panel"), action: el.dataset.action ?? "", visible: r.bottom > p.top && r.top < p.bottom && r.top < innerHeight && r.bottom > 0 };
      });
      assert.ok(info.inside, `${vp.name}: focus must stay trapped in Settings`);
      assert.ok(info.visible, `${vp.name}: focused control scrolled into view`);
      if (info.action) seen.add(info.action);
    }
    const all = await rows.evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.action!));
    for (const action of all) assert.ok(seen.has(action), `${vp.name}: Tab never reached ${action}`);

    await page.keyboard.press("Escape");
    await page.locator("#settings").waitFor({ state: "hidden" });
    console.log(`ok   ${vp.name}: ${count} rows scrolled, rebound, tabbed`);
    await context.close();
  }
} finally {
  await browser.close();
  await web.close();
}
