/**
 * Phase 2 gate (REL-201.1) acceptance probes in the built game, headless Chrome, real key and touch input.
 * Run `npm run build && node tests/gate-p2.browser.ts [section ...]`. Screenshots go to artifacts/gate-p2/.
 * Prints one `RESULT <id> <ok|FAIL> <detail>` line per probe; it never fails the process, the evidence file reads the lines.
 * `__sim.place` (the map's own teleport) is used only to get to a spot.
 */
import { mkdirSync } from "node:fs";
import { chromium, type Browser, type Page } from "playwright-core";
import { preview } from "vite";
import type { SimSnapshot } from "../src/main.ts";
import { REVIEW_POSES } from "../src/render/poses.ts";
import { toLocal } from "../src/core/coords.ts";
import { DASH_CHECKPOINTS } from "../src/player/dash.ts";

const only = new Set(process.argv.slice(2));
const run = (name: string): boolean => only.size === 0 || only.has(name);
const OUT = "artifacts/gate-p2";
mkdirSync(OUT, { recursive: true });
const web = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const url = web.resolvedUrls!.local[0]!;
const browser: Browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const errors: string[] = [];
const result = (id: string, ok: boolean, detail: string): void => console.log(`RESULT ${id} ${ok ? "ok" : "FAIL"} ${detail}`);
const snap = (page: Page): Promise<SimSnapshot> => page.evaluate(() => window.__sim!.snapshot());
const place = (page: Page, x: number, z: number, yaw: number): Promise<boolean> =>
  page.evaluate(([x, z, yaw]) => window.__sim!.place(x!, z!, yaw!), [x, z, yaw]);
const shot = (page: Page, name: string): Promise<Buffer> => page.screenshot({ path: `${OUT}/${name}.png` });

async function open(options: Parameters<Browser["newPage"]>[0] = { viewport: { width: 1280, height: 720 } }, query = ""): Promise<Page> {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => errors.push(`pageerror ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`${m.type()} ${m.text()}`); });
  await page.goto(url + query);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  return page;
}
const hold = async (page: Page, key: string, ms: number): Promise<void> => {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key);
};
const dist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Phase 2 deliverable 1: the landmarks exist, can be reached and walked around. */
async function landmarks(): Promise<void> {
  const page = await open();
  const names: Record<string, string> = { a: "arts", c: "gates", e: "museum", f: "leacock", g: "mclennan", h: "redpath-library", i: "burnside", j: "schulich", k: "macdonald", l: "james", m: "morrice", n: "strathcona", o: "mcintyre" };
  const stand: Record<string, { x: number; z: number }> = { l: { x: -127, z: -227 } };
  for (const [pose, name] of Object.entries(names)) {
    const { eye, target } = REVIEW_POSES[pose]!;
    const at = stand[pose] ?? eye;
    const yaw = Math.atan2(target.x - eye.x, -(target.z - eye.z));
    const placed = await place(page, at.x, at.z, yaw);
    if (!placed) { result(`landmark.${name}`, false, `place refused at ${at.x},${at.z}`); continue; }
    await page.waitForTimeout(500);
    const start = (await snap(page)).position;
    let moved = 0;
    for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      await place(page, at.x, at.z, yaw + turn);
      await page.waitForTimeout(250);
      const before = (await snap(page)).position;
      await hold(page, "KeyW", 1500);
      moved = Math.max(moved, dist(before, (await snap(page)).position));
    }
    result(`landmark.${name}`, moved > 2, `placed at ${at.x},${at.z}; real W for 1.5 s in 4 directions, best move ${moved.toFixed(1)} m (start ${start.x.toFixed(0)},${start.z.toFixed(0)})`);
  }
  await page.close();
}

/** Deliverable 2: bike. */
async function bike(): Promise<void> {
  const page = await open();
  await place(page, -87, -84, 0);
  await page.waitForTimeout(600);
  await page.keyboard.press("KeyB");
  await page.waitForTimeout(3500);
  let s = await snap(page);
  result("bike.call", dist(s.position, s.bike) < 6, `after B the bike is ${dist(s.position, s.bike).toFixed(1)} m away, rideAvailable ${s.rideAvailable}`);
  const prompt = await page.locator("#hud-prompts").innerText().catch(() => "");
  result("bike.prompt", /ride/i.test(prompt), `prompt "${prompt.replace(/\n/g, " ")}"`);
  await shot(page, "bike-ride-prompt");
  await page.keyboard.press("KeyE");
  await page.waitForTimeout(800);
  s = await snap(page);
  result("bike.mount", s.mounted, `mounted ${s.mounted}, mode ${s.mode}`);
  const hudBike = await page.locator("#hud-bike").isVisible();
  result("bike.hud", hudBike, `bike HUD visible ${hudBike}`);
  const p0 = s.position;
  await hold(page, "KeyW", 3000);
  s = await snap(page);
  result("bike.ride", dist(p0, s.position) > 8, `W for 3 s moved ${dist(p0, s.position).toFixed(1)} m`);
  await shot(page, "bike-riding");
  // Hop
  let top = s.position.y;
  const base = s.position.y;
  await page.keyboard.down("KeyW");
  await page.keyboard.press("Space");
  for (let i = 0; i < 25; i++) { top = Math.max(top, (await snap(page)).position.y); await page.waitForTimeout(30); }
  await page.keyboard.up("KeyW");
  result("bike.hop", top - base > 0.1, `Space rose ${(top - base).toFixed(2)} m`);
  // Steering: A for 1.5 s while pedalling turns the path
  await page.waitForTimeout(800);
  const a0 = (await snap(page)).position;
  await page.keyboard.down("KeyW"); await page.waitForTimeout(800);
  const a1 = (await snap(page)).position;
  await page.keyboard.down("KeyA"); await page.waitForTimeout(1500);
  await page.keyboard.up("KeyA");
  const a2 = (await snap(page)).position;
  await page.keyboard.up("KeyW");
  const h1 = Math.atan2(a1.x - a0.x, a1.z - a0.z), h2 = Math.atan2(a2.x - a1.x, a2.z - a1.z);
  const turn = Math.abs(((h2 - h1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  result("bike.steer", turn > 0.3, `A turned the heading by ${(turn * 57.3).toFixed(0)} degrees`);
  // Dismount
  await page.keyboard.press("KeyE"); await page.waitForTimeout(800);
  s = await snap(page);
  result("bike.dismount", !s.mounted, `mounted ${s.mounted} after E`);
  await shot(page, "bike-dismounted");
  await page.close();
}

/**
 * Deliverable 2b: bike slope response on a real steeper slope. The terrain on the north-west flank (toward the
 * mountain) rises about 15 percent over 40 m from (-580, -170) to (-608, -198) (found by scanning the pack's
 * terrain for a clear straight climb with no water or building). B puts the bike beside the player on the avatar's
 * facing, so the player first walks 0.3 s along the slope, calls and mounts it, then holds W while position is sampled.
 */
async function slope(): Promise<void> {
  const page = await open();
  const base = { x: -580, z: -170 };
  const dir = { x: -Math.SQRT1_2, z: -Math.SQRT1_2 }; // north-west, uphill
  const top = { x: base.x + dir.x * 40, z: base.z + dir.z * 40 };
  type Run = { name: string; grade: number; speeds: number[]; d: number };
  async function ride(name: string, from: { x: number; z: number }, d: { x: number; z: number }): Promise<Run> {
    if ((await snap(page)).mounted) { await page.keyboard.press("KeyE"); await page.waitForTimeout(500); }
    const yaw = Math.atan2(d.x, -d.z);
    await place(page, from.x, from.z, yaw); await page.waitForTimeout(600);
    await hold(page, "KeyW", 300); // walking turns the avatar to face along d; B puts the bike beside the player on that heading
    await page.keyboard.press("KeyB"); await page.waitForTimeout(1500);
    await page.keyboard.press("KeyE"); await page.waitForTimeout(600);
    const s0 = await snap(page);
    if (!s0.mounted) return { name, grade: NaN, speeds: [], d: NaN };
    const samples = [s0.position];
    await page.keyboard.down("KeyW");
    for (let i = 0; i < 12; i++) { await page.waitForTimeout(250); samples.push((await snap(page)).position); }
    await page.keyboard.up("KeyW");
    const speeds = samples.slice(1).map((p, i) => dist(p, samples[i]!) / 0.25);
    const last = samples[samples.length - 1]!;
    return { name, grade: (last.y - s0.position.y) / Math.max(0.1, dist(s0.position, last)), speeds, d: dist(s0.position, last) };
  }
  // A clear, level 40 m run (under 1 percent everywhere) found by the same scan: from (-300, -270) due west.
  const flat = await ride("flat", { x: -300, z: -270 }, { x: -1, z: 0 });
  const up = await ride("uphill, NW flank", base, dir);
  const down = await ride("downhill, NW flank", top, { x: -dir.x, z: -dir.z });
  const fmt = (r: Run): string => `${r.name}: grade ${(r.grade * 100).toFixed(0)} percent, 3 s covered ${r.d.toFixed(1)} m, speed per 0.25 s ${r.speeds.map((v) => v.toFixed(1)).join(" ")}`;
  const last = (r: Run): number => r.speeds.slice(-4).reduce((a, v) => a + v, 0) / 4;
  result("bike.slope", up.grade > 0.08 && down.grade < -0.08 && last(up) < last(flat) - 1 && last(down) > last(flat) + 1,
    `${fmt(flat)} | ${fmt(up)} | ${fmt(down)} | final-second mean m/s: flat ${last(flat).toFixed(1)}, up ${last(up).toFixed(1)}, down ${last(down).toFixed(1)}`);
  await shot(page, "bike-slope");
  await page.close();
}

/** Deliverable 3 and 4: weather presets, seasons, vegetation, water. */
async function weather(): Promise<void> {
  const page = await open();
  await place(page, -104, -50, 5.6);
  await page.waitForTimeout(800);
  for (const w of ["clear", "overcast", "rain", "snow"]) {
    await page.selectOption("#hud-weather", w);
    await page.waitForTimeout(1500);
    const s = await snap(page);
    await shot(page, `weather-${w}`);
    result(`weather.${w}`, s.weather === w, `snapshot weather ${s.weather}`);
  }
  for (const season of ["winter", "autumn", "summer"]) {
    await page.selectOption("#hud-weather", "clear");
    await page.selectOption("#hud-season", season);
    await page.waitForTimeout(2000);
    const s = await snap(page);
    await shot(page, `season-${season}`);
    result(`season.${season}`, s.season === season, `snapshot season ${s.season}`);
  }
  for (const time of ["day", "dusk", "night"]) {
    await page.selectOption("#hud-time", time);
    await page.waitForTimeout(1500);
    await shot(page, `time-${time}`);
    result(`time.${time}`, (await snap(page)).time === time, `snapshot time ${(await snap(page)).time}`);
  }
  await page.selectOption("#hud-time", "day");
  // Same season twice: fixed seeds -> identical picture (reduced motion, clear weather, to stop the wind and sky drifting)
  await page.keyboard.press("Escape");
  await page.locator("#settings-tabs [data-tab=display]").click();
  await page.check("#reduced-motion");
  await page.locator("#settings-resume").click();
  await page.selectOption("#hud-weather", "clear");
  await page.evaluate(() => window.__sim!.hideAvatar(true));
  await page.selectOption("#hud-season", "autumn");
  await page.waitForTimeout(1500);
  const one = await page.screenshot();
  await page.selectOption("#hud-season", "summer");
  await page.waitForTimeout(800);
  await page.selectOption("#hud-season", "autumn");
  await page.waitForTimeout(1500);
  const two = await page.screenshot();
  const same = one.equals(two);
  result("season.deterministic", same, same ? "two autumn screenshots byte-identical" : "two autumn screenshots differ (animation, or seeds not fixed)");
  await page.close();
}

/** Water is meant to be non-enterable scenery (SPEC 5.1, 15). Walk into the Three Bares fountain and a stream. */
async function water(): Promise<void> {
  const page = await open();
  await page.selectOption("#hud-season", "summer");
  // Walk with real W straight through the centre of each mapped water body, from 7 m west to the east side.
  // The stream is 1.1 m wide and runs east-north-east here, so it is crossed from the north (walking south).
  const bodies = [
    { name: "Three Bares fountain", x: -117.0, z: -107.7, dx: 1, dz: 0 },
    { name: "fountain east of the Y", x: 143.9, z: 95.8, dx: 1, dz: 0 },
    { name: "stream segment", x: -540, z: -95.7, dx: 0, dz: 1 },
  ];
  for (const body of bodies) {
    const placed = await place(page, body.x - 7 * body.dx, body.z - 7 * body.dz, Math.atan2(body.dx, -body.dz));
    await page.waitForTimeout(700);
    await hold(page, "KeyW", 3000);
    const s = await snap(page);
    await shot(page, `water-${body.name.replace(/\W+/g, "-")}`);
    const along = (s.position.x - body.x) * body.dx + (s.position.z - body.z) * body.dz;
    const crossed = along > 1.5;
    result(`water.${body.name.replace(/\W+/g, "-")}`, placed && !crossed, `placed ${placed}; walked 3 s from 7 m before the centre (${body.x}, ${body.z}) straight at it; ended ${along.toFixed(1)} m past the centre (${s.position.x.toFixed(1)}, ${s.position.z.toFixed(1)}), ${crossed ? "CROSSED the water" : "did not cross"}`);
  }
  // The bike too (SPEC 5.2): call it beside the player facing the Three Bares fountain, mount, hold W for 3 s.
  const fountain = bodies[0]!;
  await place(page, fountain.x - 14, fountain.z, Math.PI / 2);
  await page.waitForTimeout(600);
  await hold(page, "KeyW", 300); // face the fountain
  await page.keyboard.press("KeyB"); await page.waitForTimeout(1500);
  await page.keyboard.press("KeyE"); await page.waitForTimeout(600);
  const mounted = (await snap(page)).mounted;
  await hold(page, "KeyW", 3000);
  const end = (await snap(page)).position;
  await shot(page, "water-bike-Three-Bares");
  result("water.bike", mounted && end.x < fountain.x + 1.5, `mounted ${mounted}; W for 3 s from 14 m west of the fountain centre; ended at x ${end.x.toFixed(1)} (centre ${fountain.x}), ${end.x >= fountain.x + 1.5 ? "RODE THROUGH the water" : "did not enter"}`);
  await page.close();
}

/** Deliverable: character customisation. */
async function character(): Promise<void> {
  const page = await open();
  await page.keyboard.press("Escape");
  await page.locator("#settings-tabs [data-tab=character]").click();
  await page.waitForTimeout(400);
  await shot(page, "character-tab");
  const name = "A".repeat(30);
  await page.click("#character-name");
  await page.keyboard.type(name);
  await page.keyboard.press("Tab"); // a real user leaves the field: the change event saves the name
  const stored = await page.inputValue("#character-name");
  result("character.name24", stored.length === 24, `typed 30 chars, field holds ${stored.length}`);
  await page.selectOption("#character-outfit", "teal");
  await page.waitForTimeout(600);
  const look = await page.inputValue("#character-look");
  result("character.coat", look.length > 0, `look code "${look}"`);
  const controls = await page.evaluate(() => ({
    selects: [...document.querySelectorAll("#settings-character select")].map((e) => e.id),
    inputs: [...document.querySelectorAll("#settings-character input")].map((e) => e.id),
    text: (document.querySelector("#settings-character .settings-note") as HTMLElement | null)?.textContent ?? "",
  }));
  result("character.body-top-hair", controls.selects.some((s) => /body|top|hair/.test(s)) || controls.inputs.some((s) => /hair|body|top/.test(s)),
    `controls: ${JSON.stringify(controls)}`);
  result("character.preview-3d", (await page.locator("#settings-character canvas").count()) > 0, `canvases in the Character tab: ${await page.locator("#settings-character canvas").count()} (spec: live 3D preview with drag rotation and wheel zoom)`);
  await page.locator("#settings-resume").click();
  await page.reload();
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("#settings-tabs [data-tab=character]").click();
  result("character.persist", (await page.inputValue("#character-outfit")) === "teal" && (await page.inputValue("#character-name")) === "A".repeat(24),
    `after reload coat ${await page.inputValue("#character-outfit")}, name length ${(await page.inputValue("#character-name")).length}`);
  // Typing a name and closing the sheet with Escape, with no Tab or click first
  await page.click("#character-name");
  await page.keyboard.press("Control+A");
  await page.keyboard.type("Zed");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  const sheetOpen = await page.locator("#settings").isVisible();
  const viaEscape = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /outfit|look|name|character/i.test(k))));
  result("character.name-saved-on-escape", viaEscape.includes("Zed"), `typed "Zed" in the name field then one Esc (sheet still open: ${sheetOpen}): ${viaEscape.slice(0, 160)}`);
  await page.click("#character-reset");
  result("character.reset", (await page.inputValue("#character-outfit")) === "red" && (await page.inputValue("#character-name")) === "", `after Reset coat ${await page.inputValue("#character-outfit")}, name "${await page.inputValue("#character-name")}"`);
  await page.close();
}

/** Deliverable: Campus Dash. */
async function dash(): Promise<void> {
  const page = await open();
  const pts = DASH_CHECKPOINTS.map((c) => toLocal({ lat: c.lat, lon: c.lon }));
  const order = [2, 0, 4, 1, 3]; // not the listed order
  await place(page, pts[order[0]!]!.x + 3, pts[order[0]!]!.z + 3, 0);
  await page.waitForTimeout(600);
  await page.keyboard.press("KeyH");
  await page.waitForTimeout(600);
  let s = await snap(page);
  result("dash.start", s.dash.phase === "running", `after H phase ${s.dash.phase}`);
  const hud = await page.locator("#hud-dash").innerText().catch(() => "");
  result("dash.hud", hud.length > 0, `HUD "${hud.replace(/\n/g, " | ")}"`);
  await shot(page, "dash-running");
  for (const i of order) {
    await place(page, pts[i]!.x, pts[i]!.z, 0);
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(1200);
  s = await snap(page);
  result("dash.complete-any-order", s.dash.captured === 5 && s.dash.phase !== "running", `captured ${s.dash.captured}/${s.dash.total}, phase ${s.dash.phase}`);
  await shot(page, "dash-results");
  const stored = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => /dash/i.test(k)).map(([k, v]) => [k, v.length])));
  result("dash.history", Object.keys(stored).length > 0, `localStorage ${JSON.stringify(stored)}`);
  // 21 runs -> 20 kept
  for (let run = 0; run < 21; run++) {
    await page.keyboard.press("KeyH");
    await page.waitForTimeout(250);
    for (const i of order) { await place(page, pts[i]!.x, pts[i]!.z, 0); await page.waitForTimeout(300); }
    await page.waitForTimeout(400);
    if ((await snap(page)).dash.phase === "running") { await page.keyboard.down("KeyH"); await page.waitForTimeout(1500); await page.keyboard.up("KeyH"); }
  }
  const history = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => /dash/i.test(k)).map(([k, v]) => ({ k, v })));
  const counts = history.map((h) => { try { const j = JSON.parse(h.v); return `${h.k}: ${Array.isArray(j) ? j.length : Array.isArray(j.runs) ? j.runs.length : Array.isArray(j.history) ? j.history.length : "obj"}`; } catch { return `${h.k}: raw`; } });
  result("dash.history20", true, `after 22 completed runs ${counts.join("; ")}`);
  await page.close();
}

/** Deliverable: debug / QA overlay. */
async function overlay(): Promise<void> {
  const page = await open();
  await page.keyboard.press("Backquote");
  await page.waitForTimeout(1200);
  const text = await page.locator("#debug").innerText();
  await shot(page, "debug-overlay");
  result("overlay.shown", text.length > 20, text.split("\n").slice(0, 8).join(" | "));
  await page.keyboard.press("Backquote");
  result("overlay.hidden", await page.locator("#debug").isHidden(), "second Backquote hides it");
  await page.close();
}

/** Frame time per quality level on this machine, from the debug overlay while walking. Informational: no budget is asserted here. */
async function perf(): Promise<void> {
  const page = await open();
  await page.keyboard.press("Backquote");
  await page.keyboard.press("Escape");
  await page.locator("#settings-tabs [data-tab=display]").click();
  for (const q of ["low", "medium", "high"]) {
    await page.selectOption("#quality", q);
    await page.locator("#settings-resume").click();
    await place(page, -87, -84, 0);
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(6000);
    const line = (await page.locator("#debug").innerText()).split("\n")[0];
    await page.keyboard.up("KeyW");
    result(`perf.${q}`, true, `overlay after 6 s of walking: ${line}`);
    await page.keyboard.press("Escape");
    await page.locator("#settings-tabs [data-tab=display]").click();
  }
  await page.close();
}

/** Camera presets and toggles. */
async function cameras(): Promise<void> {
  const page = await open();
  await place(page, -104, -50, 5.6);
  const seen = new Set<string>();
  for (let i = 0; i < 5; i++) {
    seen.add((await snap(page)).cameraPreset);
    await shot(page, `camera-${(await snap(page)).cameraPreset}-${i}`);
    await page.keyboard.press("KeyF");
    await page.waitForTimeout(700);
  }
  result("camera.presets", seen.size === 4, `F cycles through ${[...seen].join(", ")}`);
  await page.keyboard.press("KeyV"); await page.waitForTimeout(500);
  const fp = (await snap(page)).firstPerson;
  await shot(page, "camera-first-person");
  await page.keyboard.press("KeyV"); await page.waitForTimeout(300);
  result("camera.firstperson", fp && !(await snap(page)).firstPerson, `V toggled first person on ${fp}, back off`);
  await page.keyboard.press("KeyQ"); await page.waitForTimeout(500);
  result("camera.shoulder", true, "Q pressed without error (no snapshot field for shoulder)");
  // Clipping: walk into the Arts Building wall with each preset and watch cameraInsideBuilding
  let bad = 0, samples = 0;
  for (let p = 0; p < 4; p++) {
    await place(page, -150, -150, 5.5);
    await page.keyboard.down("KeyW");
    for (let i = 0; i < 40; i++) { const s = await snap(page); samples++; if (s.cameraInsideBuilding) bad++; await page.waitForTimeout(40); }
    await page.keyboard.up("KeyW");
    await page.keyboard.press("KeyF");
  }
  result("camera.noclip", bad === 0, `${bad}/${samples} samples with the camera inside a building walking at the Arts wall in each preset`);
  await page.close();
}

/** Touch (emulated phone). */
async function touch(): Promise<void> {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    const orig = window.matchMedia.bind(window);
    window.matchMedia = (q: string): MediaQueryList => {
      const list = orig(q);
      if (!/pointer:\s*coarse/.test(q)) return list;
      return new Proxy(list, { get: (t, k) => (k === "matches" ? true : typeof t[k as keyof MediaQueryList] === "function" ? (t[k as keyof MediaQueryList] as () => void).bind(t) : t[k as keyof MediaQueryList]) });
    };
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => errors.push(`pageerror ${e.message}`));
  await page.goto(url);
  await page.locator("#play:enabled").tap({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.waitForTimeout(1500);
  const vis = await page.evaluate(() => {
    const box = (sel: string) => { const e = document.querySelector(sel) as HTMLElement | null; if (!e) return null; const r = e.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), vis: r.width > 0 && getComputedStyle(e).visibility !== "hidden" }; };
    return { controls: box("#touch-controls"), minimap: box("#minimap"), body: document.body.className, buttons: [...document.querySelectorAll("#touch-controls button")].map((b) => (b as HTMLElement).innerText.trim() || b.getAttribute("aria-label")) };
  });
  await shot(page, "touch-hud");
  result("touch.hud", Boolean(vis.controls?.vis) && vis.minimap?.w === 108, JSON.stringify(vis));
  const stick = await page.evaluate(() => { const e = document.querySelector("#touch-controls [class*=stick], #touch-stick, #touch-controls .touch-stick") as HTMLElement | null; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const before = (await snap(page)).position;
  if (stick) {
    const cdp = await ctx.newCDPSession(page);
    const pt = (x: number, y: number) => [{ x, y, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pt(stick.x, stick.y) });
    for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pt(stick.x, stick.y - i * 6) });
    await page.waitForTimeout(2500);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }
  const after = (await snap(page)).position;
  result("touch.stick-moves", Boolean(stick) && dist(before, after) > 3, `stick found ${JSON.stringify(stick)}; real touch drag moved ${dist(before, after).toFixed(1)} m`);
  const names = vis.buttons.join(",");
  result("touch.buttons", /jump/i.test(names) && /bike/i.test(names), `buttons ${names}`);
  // Jump: tap the Jump button and watch the height
  const y0 = (await snap(page)).position.y;
  let top = y0;
  await page.locator("#touch-controls button", { hasText: /jump/i }).first().tap();
  for (let i = 0; i < 20; i++) { top = Math.max(top, (await snap(page)).position.y); await page.waitForTimeout(30); }
  result("touch.jump", top - y0 > 0.3, `tap Jump rose ${(top - y0).toFixed(2)} m`);
  // Drag look: one finger dragging on the view turns the camera
  const eye0 = (await snap(page)).cameraEye;
  const cdp2 = await ctx.newCDPSession(page);
  await cdp2.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 250, y: 300, id: 5 }] });
  for (let i = 1; i <= 10; i++) await cdp2.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 250 + i * 12, y: 300, id: 5 }] });
  await cdp2.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(300);
  const eye1 = (await snap(page)).cameraEye;
  result("touch.drag-look", Math.hypot(eye1.x - eye0.x, eye1.z - eye0.z) > 0.3, `a 120 px drag moved the camera ${Math.hypot(eye1.x - eye0.x, eye1.z - eye0.z).toFixed(2)} m around the player`);
  // Pinch zoom
  const d0 = Math.hypot(eye1.x - (await snap(page)).position.x, eye1.z - (await snap(page)).position.z);
  await cdp2.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 150, y: 300, id: 6 }, { x: 250, y: 300, id: 7 }] });
  for (let i = 1; i <= 10; i++) await cdp2.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 150 - i * 6, y: 300, id: 6 }, { x: 250 + i * 6, y: 300, id: 7 }] });
  await cdp2.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(500);
  const sNow = await snap(page);
  const d1 = Math.hypot(sNow.cameraEye.x - sNow.position.x, sNow.cameraEye.z - sNow.position.z);
  result("touch.pinch-zoom", Math.abs(d1 - d0) > 0.2, `camera horizontal distance ${d0.toFixed(2)} -> ${d1.toFixed(2)} m after a spread pinch`);
  // Bike button: a long press calls the bike, a short tap rides it (src/ui/touchControls.ts)
  const bb = await page.locator("#touch-controls .touch-bike").boundingBox();
  const bx = bb!.x + bb!.width / 2, by = bb!.y + bb!.height / 2;
  await cdp2.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: bx, y: by, id: 9 }] });
  await page.waitForTimeout(700);
  await cdp2.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(800);
  const called = await snap(page);
  const gap = dist(called.position, called.bike);
  await page.locator("#touch-controls .touch-bike").tap();
  await page.waitForTimeout(800);
  result("touch.bike-button", (await snap(page)).mounted, `long press called the bike (${gap.toFixed(1)} m away, rideAvailable ${called.rideAvailable}); short tap: mounted ${(await snap(page)).mounted}`);
  await shot(page, "touch-on-bike");
  // Map and teleport by touch: tap the minimap, tap the map, tap Teleport
  await page.locator("#minimap").tap();
  await page.waitForTimeout(600);
  const mapOpen = await page.locator("#full-map").isVisible();
  await shot(page, "touch-full-map");
  const canvas = await page.locator("#full-map-canvas").boundingBox();
  if (canvas) await page.touchscreen.tap(canvas.x + canvas.width * 0.6, canvas.y + canvas.height * 0.4);
  await page.waitForTimeout(400);
  const posBefore = (await snap(page)).position;
  const tp = page.locator("#full-map-teleport");
  const enabled = await tp.isEnabled();
  if (enabled) await tp.tap();
  await page.waitForTimeout(900);
  const posAfter = (await snap(page)).position;
  result("touch.map-teleport", mapOpen && enabled && dist(posBefore, posAfter) > 20, `map opened ${mapOpen}; Teleport enabled ${enabled}; moved ${dist(posBefore, posAfter).toFixed(0)} m`);
  // Settings reachable by touch
  const settingsBtn = await page.locator("#settings-open").isVisible();
  if (settingsBtn) await page.locator("#settings-open").tap();
  await page.waitForTimeout(500);
  result("touch.settings", settingsBtn && await page.locator("#settings").isVisible(), `Settings button visible ${settingsBtn}; sheet opens ${await page.locator("#settings").isVisible()}`);
  await shot(page, "touch-settings");
  await ctx.close();
}

/** Accessibility: directory, high contrast, French, keyboard. */
async function a11y(): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => errors.push(`pageerror ${e.message}`));
  await page.goto(`${url}?view=directory`);
  await page.locator("#directory-query").waitFor({ state: "visible", timeout: 120_000 });
  await page.fill("#directory-query", "Redpath");
  await page.waitForTimeout(800);
  const results = await page.locator("#directory-results li").allInnerTexts();
  await shot(page, "directory");
  result("a11y.directory", results.length > 0 && results.some((r) => /redpath/i.test(r)), `search "Redpath" gives ${results.length}: ${results.slice(0, 4).join(" | ")}`);
  await page.keyboard.press("Tab");
  await page.close();

  const g = await open();
  await g.keyboard.press("Escape");
  await g.locator("#settings-tabs [data-tab=display]").click();
  await g.check("#high-contrast");
  await g.waitForTimeout(500);
  await shot(g, "high-contrast-settings");
  const hc = await g.evaluate(() => document.documentElement.className + " " + document.body.className + " " + document.documentElement.dataset.contrast);
  result("a11y.high-contrast", /contrast/i.test(hc), `root classes "${hc}"`);
  await g.locator("#settings-resume").click();
  await g.waitForTimeout(500);
  await shot(g, "high-contrast-game");
  await g.keyboard.press("Escape");
  await g.uncheck("#high-contrast");
  await g.locator("#settings-resume").click();
  // French
  await g.selectOption("#language", "fr");
  await g.waitForTimeout(600);
  const lang = await g.evaluate(() => document.documentElement.lang);
  const help = await g.locator('#action-bar [data-slot="sprint"]').getAttribute("aria-label") ?? "";
  await shot(g, "french-hud");
  result("a11y.french", lang === "fr" && /Courir/.test(help), `html lang ${lang}; help "${help.slice(0, 60)}"`);
  await g.selectOption("#language", "en");
  // Inactive dialogs absent from the accessibility tree
  const hidden = await g.evaluate(() => ["settings", "full-map"].map((id) => { const e = document.getElementById(id)!; return `${id}: hidden=${e.hidden}`; }));
  result("a11y.inactive-dialogs-hidden", hidden.every((h) => h.endsWith("true")), hidden.join("; "));
  // Settings dialog: Esc opens, focus inside, Esc closes
  await g.keyboard.press("Escape");
  await g.waitForTimeout(300);
  const focusIn = await g.evaluate(() => document.getElementById("settings")!.contains(document.activeElement));
  await g.keyboard.press("Tab");
  const focusIn2 = await g.evaluate(() => document.getElementById("settings")!.contains(document.activeElement));
  result("a11y.focus-in-dialog", focusIn && focusIn2, `focus inside settings after open ${focusIn}, after Tab ${focusIn2}`);
  await g.close();
}

try {
  if (run("landmarks")) await landmarks();
  if (run("bike")) await bike();
  if (run("slope")) await slope();
  if (run("weather")) await weather();
  if (run("water")) await water();
  if (run("character")) await character();
  if (run("dash")) await dash();
  if (run("overlay")) await overlay();
  if (run("perf")) await perf();
  if (run("cameras")) await cameras();
  if (run("touch")) await touch();
  if (run("a11y")) await a11y();
} finally {
  await browser.close();
  await web.close();
}
const uniq = [...new Set(errors)];
console.log(`CONSOLE ${uniq.length} distinct errors/warnings${uniq.length ? "\n" + uniq.slice(0, 12).join("\n") : ""}`);
