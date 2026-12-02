/**
 * ART-117: how far two sets of same-named screenshots differ (dusk pin).
 * Usage: node tools/shot-diff.ts <before-dir> <after-dir> [prefix=dusk-] [maxMean=2.5]
 * Prints mean absolute channel difference (0-255) and the share of pixels off by more than 24
 * in any channel, per file; exits 1 if a mean exceeds the limit. Falling snow and the avatar's
 * idle sway, and rain streaks make a few pixels differ even between identical builds, hence a threshold.
 */
import { readdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const [before, after, prefix = "dusk-", limit = "2.5"] = process.argv.slice(2);
if (!before || !after) throw new Error("usage: shot-diff <before-dir> <after-dir> [prefix] [maxMean]");
const files = readdirSync(before).filter((f) => f.startsWith(prefix) && f.endsWith(".png"));
const browser = await chromium.launch({ channel: "chrome", headless: true });
let worst = 0;
try {
  const page = await browser.newPage();
  for (const file of files) {
    const [a, b] = [before, after].map((dir) => readFileSync(`${dir}/${file}`).toString("base64"));
    const r = await page.evaluate(async ([x, y]) => {
      const load = async (b64: string) => {
        const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
        const c = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
        c.drawImage(bitmap, 0, 0);
        return c.getImageData(0, 0, bitmap.width, bitmap.height).data;
      };
      const [p, q] = [await load(x!), await load(y!)];
      let sum = 0, off = 0;
      for (let i = 0; i < p.length; i += 4) {
        const d = [0, 1, 2].map((k) => Math.abs(p[i + k]! - q[i + k]!));
        sum += d[0]! + d[1]! + d[2]!;
        if (Math.max(...d) > 24) off++;
      }
      return { mean: sum / (p.length / 4) / 3, off: off / (p.length / 4) };
    }, [a, b] as [string, string]);
    worst = Math.max(worst, r.mean);
    console.log(`${file} mean ${r.mean.toFixed(3)} off ${(r.off * 100).toFixed(2)}%`);
  }
} finally {
  await browser.close();
}
console.log(`worst mean ${worst.toFixed(3)} (limit ${limit})`);
if (worst > Number(limit)) process.exit(1);
