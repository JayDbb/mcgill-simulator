/**
 * ART-117: luminance of the ground and the avatar per season, weather and time, at three fixed poses.
 * Usage: npm run build && node tools/night-luma.ts [times=night] [outDir=artifacts/night] [jsonFile]
 * Env SEASONS=winter,autumn,summer narrows the seasons. Headless Chrome only; saves the screenshots.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium, type Page } from "playwright-core";
import { preview } from "vite";
import { POSES } from "../src/render/poses.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";

const times = (process.argv[2] ?? "night").split(",");
const out = process.argv[3] ?? "artifacts/night";
const jsonFile = process.argv[4];
const seasons = (process.env.SEASONS ?? "winter,autumn,summer").split(",");
const weathers = ["clear", "overcast", "rain", "snow"];
mkdirSync(out, { recursive: true });
const pose = (name: "gates" | "path") => {
  const { eye, target } = POSES[name]!;
  return { x: eye.x, z: eye.z, yaw: Math.atan2(target.x - eye.x, -(target.z - eye.z)) };
};
const spots = { spawn: { x: PLAY_SPAWN.x, z: PLAY_SPAWN.z, yaw: PLAY_SPAWN.facing }, gates: pose("gates"), path: pose("path") };

/** Runs in the page: luma of the ground strip and of the avatar, from the two screenshots. */
const analyse = async ([shown, hidden]: [string, string]) => {
  const load = async (b64: string) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    c.drawImage(bitmap, 0, 0);
    return c.getImageData(0, 0, bitmap.width, bitmap.height);
  };
  const a = await load(shown);
  const b = await load(hidden);
  const { width: w, height: h } = a;
  const luma = (d: Uint8ClampedArray, i: number) => 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;
  const flag = new Uint8Array(w * h);
  for (let y = Math.floor(h * 0.3); y < h * 0.95; y++)
    for (let x = Math.floor(w * 0.3); x < w * 0.7; x++) {
      const i = (y * w + x) * 4;
      if (Math.abs(a.data[i]! - b.data[i]!) + Math.abs(a.data[i + 1]! - b.data[i + 1]!) + Math.abs(a.data[i + 2]! - b.data[i + 2]!) > 24) flag[y * w + x] = 1;
    }
  const mask = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      if (!flag[y * w + x]) continue;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n += flag[(y + dy) * w + x + dx]!;
      if (n >= 6) mask[y * w + x] = 1;
    }
  const R = 8;
  const near = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (mask[y * w + x]) for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy >= 0 && yy < h && xx >= 0 && xx < w) near[yy * w + xx] = 1;
      }
  const stats = (v: number[]) => {
    v.sort((p, q) => p - q);
    return { mean: v.reduce((s, x) => s + x, 0) / Math.max(1, v.length), p5: v[Math.floor(v.length * 0.05)] ?? 0, n: v.length };
  };
  const ground: number[] = [], avatar: number[] = [], ring: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (mask[y * w + x]) avatar.push(luma(a.data, i));
      else if (near[y * w + x]) ring.push(luma(b.data, i));
      if (y > h * 0.72 && !near[y * w + x]) ground.push(luma(b.data, i));
    }
  return { ground: stats(ground), avatar: stats(avatar), ring: stats(ring) };
};

const server = await preview({ preview: { port: 0, strictPort: false }, logLevel: "warn" });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=gl", "--ignore-gpu-blocklist"] });
const rows: unknown[] = [];
try {
  const page: Page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(120_000);
  await page.goto(server.resolvedUrls!.local[0]!);
  await page.locator("#play:enabled").click({ timeout: 180_000 });
  await page.locator("#minimap").waitFor();
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title, #minimap, .touch-controls { visibility: hidden !important; }" });
  for (const time of times) for (const season of seasons) for (const weather of weathers) {
    await page.evaluate(([t, w, s]) => {
      for (const [id, v] of [["#hud-time", t], ["#hud-weather", w], ["#hud-season", s]] as const) {
        const el = document.querySelector<HTMLSelectElement>(id)!;
        el.value = v!;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }, [time, weather, season]);
    for (const [name, spot] of Object.entries(spots)) {
      await page.evaluate(([x, z, yaw]) => window.__sim!.place(x!, z!, yaw!), [spot.x, spot.z, spot.yaw]);
      await page.waitForTimeout(1200);
      const file = `${out}/${time}-${season}-${weather}-${name}`;
      await page.evaluate(() => window.__sim!.hideAvatar(false));
      await page.waitForTimeout(150);
      const shown = await page.screenshot({ path: `${file}.png` });
      await page.evaluate(() => window.__sim!.hideAvatar(true));
      await page.waitForTimeout(150);
      const hidden = await page.screenshot();
      await page.evaluate(() => window.__sim!.hideAvatar(false));
      const r = await page.evaluate(analyse, [shown.toString("base64"), hidden.toString("base64")] as [string, string]);
      rows.push({ time, season, weather, spot: name, ...r });
      console.error(`${time} ${season} ${weather} ${name}: ground ${r.ground.mean.toFixed(1)}/${r.ground.p5.toFixed(1)} avatar ${r.avatar.mean.toFixed(1)} (${r.avatar.n}px) ring ${r.ring.mean.toFixed(1)}`);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
if (jsonFile) writeFileSync(jsonFile, JSON.stringify(rows, null, 1));
