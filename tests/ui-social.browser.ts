/**
 * SEC-302.3 and SEC-303.1. Run `npm run build && node tests/ui-social.browser.ts` in Chrome.
 * Drives the built game against a real local server. Screenshots go to artifacts/ (not committed).
 * `node tests/ui-social.browser.ts --panel-only` needs no build: it mounts the dialog alone through
 * the Vite dev server, without the 3D campus, and skips the checks that need the game.
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { createServer, preview } from "vite";
import { ORIGIN, startServer } from "./server-helpers.ts";

const panelOnly = process.argv.includes("--panel-only");
/** The language menu and the one button the dialog needs, with no game behind them. */
const PANEL_PAGE = `<!doctype html><html lang="en"><meta charset="UTF-8"><title>panel</title><link rel="icon" href="data:,">
<select id="language"><option value="en">English</option><option value="fr">Français</option></select>
<button type="button" id="social-open" data-text="socialOpen">open</button>
<script type="module">
  import "/src/ui/style.css";
  import { Locale } from "/src/ui/locale.ts";
  import { mountSocial } from "/src/ui/social/panel.ts";
  mountSocial({ trigger: document.getElementById("social-open"), locale: new Locale(document.getElementById("language")), beforeOpen() {} });
</script>`;

async function serve() {
  if (!panelOnly) return preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
  // Served by the dev server itself: Chrome blocks loopback requests from an intercepted page.
  const dev = await createServer({
    server: { port: 0, host: "localhost", hmr: false },
    logLevel: "warn",
    plugins: [{
      name: "panel-probe",
      configureServer(vite) {
        vite.middlewares.use((request, response, next) => {
          if (request.url !== "/panel-probe") return next();
          response.setHeader("Content-Type", "text/html; charset=utf-8");
          response.end(PANEL_PAGE);
        });
      },
    }],
  });
  return dev.listen();
}

const web = await serve();
const gameUrl = web.resolvedUrls!.local[0]! + (panelOnly ? "panel-probe" : "");
const gameOrigin = new URL(gameUrl).origin;
const api = await startServer({ SERVER_PUBLIC_URL: gameOrigin, SERVER_ALLOWED_ORIGINS: `${gameOrigin},${ORIGIN}` });
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
const step = (what: string): void => console.log(`ok   ${what}`);

try {
  mkdirSync("artifacts", { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce", locale: "en-CA" });
  page.setDefaultTimeout(30_000);
  const toServer: string[] = [];
  const problems: string[] = [];
  const logs: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).port === String(api.port)) toServer.push(`${request.method()} ${request.url()}`);
  });
  const sockets: string[] = [];
  page.on("websocket", (socket) => sockets.push(socket.url()));
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => logs.push(message.text()));

  const focusInDialog = (): Promise<boolean> =>
    page.evaluate(() => document.getElementById("social")!.contains(document.activeElement));
  const status = (text: string): Promise<void> => page.locator("#social-status", { hasText: text }).waitFor();
  const dialogState = (): Promise<{ hidden: boolean; inert: boolean }> =>
    page.locator("#social").evaluate((el) => ({ hidden: el.hasAttribute("hidden"), inert: el.hasAttribute("inert") }));
  const play = async (p: Page): Promise<void> => {
    if (panelOnly) return;
    await p.locator("#play:enabled").click({ timeout: 180_000 });
    await p.locator("#minimap").waitFor();
  };
  const openDialog = async (): Promise<void> => {
    if (!panelOnly) await page.locator("#settings-open").click();
    await page.locator("#social-open").click();
    await page.locator("#social").waitFor();
  };

  await page.goto(gameUrl);
  await play(page);
  await page.locator("#social").waitFor({ state: "attached" });
  assert.deepEqual(await dialogState(), { hidden: true, inert: true });
  await openDialog();
  if (!panelOnly) assert.ok(await page.locator("#settings").isHidden());
  assert.ok(await focusInDialog());
  assert.deepEqual(toServer, []);
  step("the game and the closed or unconfigured dialog send nothing to the server");
  await page.screenshot({ path: "artifacts/social-off.png" });

  for (const key of ["Tab", "Shift+Tab"]) {
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press(key);
      assert.ok(await focusInDialog(), `focus left the dialog on ${key}`);
    }
  }
  if (!panelOnly) {
    await page.locator("#social-close").focus();
    await page.keyboard.press("KeyM");
    assert.ok(await page.locator("#full-map").isHidden(), "M opened the map behind the dialog");
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await page.keyboard.press("KeyM");
    assert.ok(await page.locator("#full-map").isHidden(), "M opened the map after focus slipped out");
  }
  await page.keyboard.press("Escape");
  assert.deepEqual(await dialogState(), { hidden: true, inert: true });
  if (!panelOnly) assert.ok(await page.locator("#settings").isHidden(), "Escape also opened the settings");
  step("focus stays inside, Escape closes, and the closed dialog is hidden and inert");

  await openDialog();
  await page.locator("#social-url").fill("https://example.com");
  await page.keyboard.press("Enter");
  await status("on this computer");
  assert.deepEqual(toServer, []);
  await page.locator("#social-url").fill(api.base);
  await page.keyboard.press("Enter");
  await page.locator("#social-signin").waitFor();
  await page.waitForFunction(() => document.getElementById("social")!.getAttribute("aria-busy") === "false");
  assert.deepEqual(toServer, [`GET ${api.base}/api/health`]);
  assert.equal(await page.locator("#social-status.is-error").count(), 0, "the health check failed");
  step("a non-local address is refused; turning on sends one health check, which succeeds");

  api.rest();
  await page.locator("#social-email").fill("browser@example.test");
  await page.locator("#social-age").check();
  await page.locator("#social-send").click();
  await status("Request accepted");
  await page.screenshot({ path: "artifacts/social-sign-in.png" });
  const link = api.mailer.sent.at(-1)!.link;
  const linkToken = link.split("#signin=")[1]!;

  // Opening the link only fills the form: nothing is sent until the player signs in.
  const before = toServer.length;
  await page.evaluate((token) => { location.hash = `signin=${token}`; }, linkToken);
  await page.waitForFunction(() => location.hash === "");
  assert.equal(await page.locator("#social-link").inputValue(), linkToken);
  assert.equal(toServer.length, before);
  await page.locator("#social-verify").click();
  await page.locator("#social-account").waitFor();
  await status("Signed in.");
  assert.ok(await focusInDialog(), "focus was lost when the sign-in form went away");
  step("an opened link leaves the address bar, fills the form and signs in only on request");

  await page.locator("#social-presence").check();
  await status("Saved.");
  const other = await api.present();
  // The server allows only simple names; written directly, this proves that the panel shows text, not markup.
  const stored = (await api.storage.userByPublicId(other.user.publicId))!;
  const hostile = '<img src=x onerror="window.__pwned=1">';
  await api.storage.updateProfile(stored.id, { displayName: hostile });
  await api.join(other);
  await page.locator("#social-join").click();
  const row = page.locator("#social-players li").first();
  await row.waitFor();
  assert.equal(await row.locator("bdi").textContent(), hostile);
  assert.equal(await page.locator("#social img").count(), 0);
  assert.equal(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned), undefined);
  step("another player is listed, with a hostile name shown as plain text");
  await page.screenshot({ path: "artifacts/social-room.png" });

  // From the list: report takes two actions (Report, then a reason), mute and block one each.
  await row.locator('[data-action="report"]').click();
  await row.locator('[data-reason="harassment"]').click();
  await status("Report sent about");
  assert.equal((await api.storage.reports("open", 10, 0)).length, 1);
  await row.locator('[data-action="mute"]').click();
  await status("Muted");
  await row.locator('[data-action="block"]').click();
  await status("Blocked.");
  await row.getByText("(left)").waitFor();
  assert.equal(await page.locator("#social-blocked li").count(), 1);
  assert.equal(await page.locator("#social-muted li").count(), 1);
  step("report (two actions), mute and block (one action each) work from the list");
  await page.screenshot({ path: "artifacts/social-blocked.png" });
  await page.locator("#social-blocked button").click();
  await status("Unblocked");
  assert.ok(await focusInDialog(), "focus was lost when the blocked row went away");
  assert.equal(await page.locator("#social-blocked li").count(), 0);

  await page.keyboard.press("Escape");
  await page.locator("#language").selectOption("fr");
  await openDialog();
  assert.equal(await page.locator("#social-title").textContent(), "Compte et sécurité");
  await page.locator("#social-account").waitFor();
  assert.equal(await page.locator("#social-players li").count(), 0, "closing should leave the room");
  await page.screenshot({ path: "artifacts/social-french.png" });
  await page.setViewportSize({ width: 360, height: 640 });
  assert.ok(await page.locator("#social .social-panel").evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.screenshot({ path: "artifacts/social-narrow.png" });
  await page.setViewportSize({ width: 1280, height: 720 });
  step("French, a narrow screen, and leaving the room on close");

  await page.locator("#social-signout").click();
  await page.locator("#social-signin").waitFor();
  await page.locator("#social-disable").click();
  await page.locator("#social-setup").waitFor();
  const count = toServer.length;
  await page.reload();
  await play(page);
  await openDialog();
  assert.equal(toServer.length, count);
  step("after turning off, a reload and the dialog send nothing");

  // The dev server opens its own socket; only the ones to the social server count.
  const roomSockets = sockets.filter((url) => new URL(url).port === String(api.port));
  assert.deepEqual([...new Set(roomSockets)], [`ws://127.0.0.1:${api.port}/api/mp/ws`]);
  for (const secret of [linkToken, "browser@example.test"]) {
    assert.ok(![...toServer, ...sockets, ...logs].join("\n").includes(secret), "secret in a URL or the console");
  }
  assert.deepEqual(problems, []);

  // The server is gone: the game still plays, and the panel says why it cannot connect.
  await page.locator("#social-url").fill(api.base);
  await api.close();
  await page.locator("#social-enable").click();
  await page.locator("#social-status.is-error").waitFor();
  await page.screenshot({ path: "artifacts/social-unreachable.png" });
  await page.locator("#social-close").click();
  if (!panelOnly) assert.ok(await page.locator("#minimap").isVisible());
  assert.deepEqual(problems, []);
  step(panelOnly ? "with no server the panel explains why" : "with no server the panel explains it and the game keeps running");
} finally {
  await browser.close();
  await api.close().catch(() => {});
  await web.close();
}
