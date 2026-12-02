/**
 * FEAT-308.10: one browser pass — load, enter, walk, see events as moderator, opt out.
 * Usage: npx vite build && node --experimental-strip-types tools/analytics-verify.ts
 */
import { chromium } from "playwright-core";
import { preview } from "vite";
import { startServer } from "../tests/server-helpers.ts";

const server = await startServer({ SERVER_ANALYTICS_ENABLED: "true" }, { now: () => Date.now() });
const mod = await server.moderator();

const web = await preview({
  preview: {
    port: 0,
    strictPort: false,
    proxy: {
      "/api": { target: server.base, changeOrigin: true },
    },
  },
  logLevel: "warn",
});
const site = web.resolvedUrls!.local[0]!;

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--use-angle=gl", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(180_000);
await page.addInitScript(() => {
  (window as unknown as { __ANALYTICS_TRAFFIC__: string }).__ANALYTICS_TRAFFIC__ = "public";
});

let collectHits = 0;
page.on("request", (req) => {
  if (req.method() === "POST" && req.url().includes("/api/analytics/collect")) collectHits += 1;
});

await page.goto(site);
await page.locator("#play:enabled").click({ timeout: 180_000 });
await page.locator("#minimap").waitFor();
await page.waitForFunction(() => Boolean(window.__sim));
await page.evaluate(() => window.__sim!.setAnalyticsConsent(true));
await page.keyboard.down("KeyW");
await page.waitForTimeout(2500);
await page.keyboard.up("KeyW");
await page.evaluate(() => window.__sim!.flushAnalytics());
await page.waitForTimeout(800);

const now = Date.now() + 60_000;
const overview = await server.request("GET", `/api/mod/analytics?section=overview&from=0&to=${now}`, {
  token: mod.token,
});
const funnel = await server.request("GET", `/api/mod/analytics?section=funnel&from=0&to=${now}`, {
  token: mod.token,
});

const visitors = overview.body.overview?.visitors ?? 0;
const players = overview.body.overview?.players ?? 0;
const steps = (funnel.body.funnel ?? []) as Array<{ name: string; count: number }>;
const count = (name: string): number => steps.find((s) => s.name === name)?.count ?? 0;

console.log(
  `RESULT played visitors=${visitors} players=${players} visit=${count("visit")} enter=${count("enter_campus")} action=${count("first_real_action")} collects=${collectHits}`,
);

const afterPlay = collectHits;
await page.evaluate(() => window.__sim!.setAnalyticsConsent(false));
await page.keyboard.down("KeyW");
await page.waitForTimeout(1000);
await page.keyboard.up("KeyW");
await page.evaluate(() => window.__sim!.flushAnalytics());
await page.waitForTimeout(500);
const stillPlaying = await page.locator("#minimap").isVisible();
const noNewCollects = collectHits === afterPlay;
console.log(`RESULT opt_out campus=${stillPlaying ? "ok" : "FAIL"} no_new_collects=${noNewCollects}`);

const signedOut = await server.request("GET", "/api/mod/analytics?section=overview");
const user = await server.signIn("player@example.com");
const forbidden = await server.request("GET", `/api/mod/analytics?section=overview`, { token: user.token });
console.log(`RESULT auth signed_out=${signedOut.status} non_mod=${forbidden.status}`);

// Collector down: fulfill collect with 503; walking still works.
await page.route("**/api/analytics/collect", async (route) => {
  await route.fulfill({
    status: 503,
    contentType: "application/json",
    body: JSON.stringify({ error: "analytics-disabled" }),
  });
});
await page.evaluate(() => window.__sim!.setAnalyticsConsent(true));
await page.keyboard.down("KeyW");
await page.waitForTimeout(1000);
await page.keyboard.up("KeyW");
await page.evaluate(() => window.__sim!.flushAnalytics());
const collectorDownOk = await page.locator("#minimap").isVisible();
console.log(`RESULT collector_down campus=${collectorDownOk ? "ok" : "FAIL"}`);

const ok =
  visitors >= 1 &&
  players >= 1 &&
  count("visit") >= 1 &&
  count("enter_campus") >= 1 &&
  count("first_real_action") >= 1 &&
  stillPlaying &&
  noNewCollects &&
  signedOut.status === 401 &&
  forbidden.status === 403 &&
  collectorDownOk;

console.log(`RESULT FEAT-308 ${ok ? "ok" : "FAIL"}`);

await browser.close();
await web.close();
await server.close();
process.exit(ok ? 0 : 1);
