/**
 * Review screenshots of the upper-campus sports and green space (Rutherford Park pitch, McTavish
 * pumping station, tennis courts, Forbes Field), from a dev server, with no HUD.
 * Usage: node tools/upper-sports-shots.ts [outDir] [nameFilter]
 * Eye and target are local metres; heights are above the terrain at that spot.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import type { Pose } from "../src/render/poses.ts";

const p = (x: number, z: number, height: number): Pose["eye"] => ({ x, z, height });

export const SHOTS: Record<string, Pose> = {
  // Pumping station: west facade from the pitch edge, 3/4 from the north-west, aerial, street side.
  "station-west": { eye: p(-300, -190, 2.4), target: p(-258, -205, 9) },
  "station-nw": { eye: p(-295, -285, 6), target: p(-258, -230, 8) },
  "station-south": { eye: p(-280, -105, 8), target: p(-256, -170, 8) },
  "station-street": { eye: p(-215, -150, 2.4), target: p(-250, -205, 9) },
  "station-aerial": { eye: p(-330, -330, 70), target: p(-262, -205, 20) },
  // Rutherford pitch.
  "pitch-level": { eye: p(-300, -165, 1.8), target: p(-350, -250, 1.2) },
  "pitch-aerial": { eye: p(-250, -90, 85), target: p(-335, -235, 10) },
  "pitch-dusk": { eye: p(-420, -290, 30), target: p(-290, -190, 8) },
  // Tennis and Forbes.
  "tennis-level": { eye: p(-590, -822, 2), target: p(-612, -862, 1.4) },
  "tennis-aerial": { eye: p(-575, -820, 45), target: p(-607, -862, 0) },
  "tennis-top": { eye: p(-606, -800, 120), target: p(-606, -865, 0) },
  "tennis-34": { eye: p(-635, -895, 9), target: p(-598, -855, 1) },
  "forbes-level": { eye: p(-505, -775, 2), target: p(-585, -820, 1.5) },
  "forbes-aerial": { eye: p(-470, -740, 70), target: p(-560, -830, 0) },
};

const out = process.argv[2] ?? "artifacts/upper-sports";
const filter = process.argv[3] ?? "";
const port = 4400 + Math.floor(Math.random() * 500);
const extra = process.env.SHOT_QUERY ? `&${process.env.SHOT_QUERY}` : "";
const server = await createServer({ server: { port, strictPort: false }, logLevel: "warn" });
await server.listen();
const url = server.resolvedUrls!.local[0]!;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist", "--use-angle=gl", "--enable-unsafe-swiftshader"] });
const problems: string[] = [];
try {
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/ReadPixels|GPU stall/.test(m.text())) problems.push(m.text());
  });
  await page.goto(`${url}?pose=vista${extra}`);
  await page.locator("body[data-pose-ready]").waitFor({ timeout: 180_000 });
  await page.addStyleTag({ content: "#hud, #credits, #fps, #title { display: none !important; }" });
  for (const [name, pose] of Object.entries(SHOTS)) {
    if (filter && !name.includes(filter)) continue;
    await page.evaluate((next) => window.__sim!.lookFrom(next), pose);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}.png` });
    console.log(`saved ${out}/${name}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
