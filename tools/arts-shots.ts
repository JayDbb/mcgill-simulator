/**
 * Arts Building / Roddick Gates / Lower Field review shots from the dev server.
 * Usage: SHOTS_PORT=4600 node tools/arts-shots.ts [outDir] [season] [nameFilter]
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import type { Pose } from "../src/render/poses.ts";

const out = process.argv[2] ?? "artifacts/arts";
const season = process.argv[3] ?? "";
const filter = process.argv[4] ?? "";
const port = Number(process.env.SHOTS_PORT ?? 4600);
const P = (ex: number, ez: number, eh: number, tx: number, tz: number, th: number): Pose =>
  ({ eye: { x: ex, z: ez, height: eh }, target: { x: tx, z: tz, height: th } });
const VIEWS: Record<string, Pose> = {
  front: P(-123, -135, 3, -163, -164.5, 11),
  front2: P(-136, -146, 1.7, -163, -165, 12),
  tq: P(-119, -106, 7, -163, -164, 10),
  aerial: P(-60, -60, 60, -163, -170, 8),
  west: P(-190, -170, 3, -165, -200, 8),
  gates: P(67, -2, 1.8, 40, -19, 3),
  gates2: P(62, 6, 2.4, 45, -4, 3.2),
  gatesAir: P(75, 10, 25, 50, -14, 2),
  top: P(-146.3, -152.3, 40, -146.8, -152.8, 0),
  bed: P(-128, -134, 2.2, -150, -155, 1.5),
  goal: P(-30, -10, 4, -52, -31, 2),
  front3: P(-123, -135, 3, -163, -164.5, 11),
  bed3: P(-137, -140, 6, -145, -153.5, 0),
  bed2: P(-142.7, -135.3, 1.7, -149, -158, 4),
  lower: P(-60, 0, 30, -110, -60, 0),
  lower2: P(-40, -20, 14, -100, -60, 4),
  mtPitch: P(-310, -190, 2.5, -256, -200, 10),
  mtPitch2: P(-300, -150, 4, -256, -210, 9),
  mtStreet: P(-228, -160, 2, -251, -200, 10),
  mtStreet2: P(-225, -240, 2.5, -252, -205, 10),
  mtAir: P(-330, -120, 60, -260, -210, 5),
  rink: P(-40, -5, 22, -84, -42, 0),
  rink2: P(-115, -15, 14, -82, -42, 0),
};
const server = await createServer({ server: { port, strictPort: false }, logLevel: "warn" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl"] });
try {
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("console", (m) => { if (m.text().startsWith("BED")) console.log(m.text()); });
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto(`${url}?pose=a`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  // `season` is "season/time/weather", e.g. "summer/day/clear".
  const [se, ti, we] = season.split("/");
  for (const [id, value] of [["season", se], ["time", ti], ["weather", we]] as const) {
    if (!value) continue;
    await page.evaluate(([i, v]) => {
      const el = document.querySelector<HTMLSelectElement>(`#hud-${i}`)!;
      el.value = v!;
      el.dispatchEvent(new Event("change"));
    }, [id, value]);
  }
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title, #boot { display: none !important; }" });
  for (const [name, pose] of Object.entries(VIEWS)) {
    if (filter && !name.includes(filter)) continue;
    await page.evaluate((p) => window.__sim!.lookFrom(p), pose);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
