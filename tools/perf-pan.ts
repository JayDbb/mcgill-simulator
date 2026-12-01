/**
 * ART-102.2: is the picture stable while the camera moves? Consecutive screenshots of a very slow,
 * frame-by-frame camera move from fixed poses, with the pixel look on and off, scored by
 * tools/perf/shimmer.ts. The move depends only on the frame number, so every run films the same
 * thing; falling snow, rain and wind are held by Reduced motion. A still camera is filmed too: it
 * shows how much changes without any camera move, and should be nothing.
 *
 * Usage: `npm run perf:pan` (builds first). Chrome is headless unless HEADED=1, which opens visible
 * windows. Environment: GPU=nvidia, HEADED=1, QUALITIES, POSES, FRAMES. Frames of the first pose go
 * to artifacts/perf/pan/ for people to look through.
 * The score says nothing about how the shimmer looks; see data/reports/performance.md.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { EXPLORE } from "../src/camera/orbit.ts";
import { POSES, type Pose } from "../src/render/poses.ts";
import { assertRealGpu, GPU, load1, newPage, open } from "./perf/browser.ts";
import { readPng } from "./perf/png.ts";
import { annotatedCrop } from "./perf/pngwrite.ts";
import { edgeMask, flickerMap, shimmer } from "./perf/shimmer.ts";

const WIDTH = 1280;
const HEIGHT = 720;
/** The credits bar below this line is left out. */
const KEPT = 660;
/** Where the metrics and crops go; a TAG keeps a before and an after side by side. */
const SAVE = `data/reports/shimmer${process.env.TAG ? `-${process.env.TAG}` : ""}`;
/** Which moves to film; the default is all of them. */
const ONLY = (process.env.MOVES ?? "turn,sidestep,still").split(",");
const LOOKS = (process.env.LOOKS ?? "on,off").split(",");
const FRAMES = Number(process.env.FRAMES ?? 60);
/** The still control is filmed for as many frames as the moves, so that both have the same noise. */
const STILL = Number(process.env.STILL ?? FRAMES);
const QUALITIES = (process.env.QUALITIES ?? "high,low").split(",");
const NAMES = (process.env.POSES ?? "vista,gates,path,mountain,downtown").split(",");
/** Art pixels per frame at the middle of the screen, with 360 art lines. */
const SPEED = 0.1;
const TURN = SPEED / (180 / Math.tan((EXPLORE.fov * Math.PI) / 360));
/** A sideways step in metres per frame: a slow walk (0.6 m/s at 60 frames a second). */
const STEP = 0.01;

const MOVES: Record<string, (pose: Pose, frame: number) => Pose> = {
  turn(pose, frame) {
    const angle = TURN * frame;
    const [dx, dz] = [pose.target.x - pose.eye.x, pose.target.z - pose.eye.z];
    return {
      eye: pose.eye,
      target: {
        x: pose.eye.x + dx * Math.cos(angle) - dz * Math.sin(angle),
        z: pose.eye.z + dx * Math.sin(angle) + dz * Math.cos(angle),
        height: pose.target.height,
      },
    };
  },
  sidestep(pose, frame) {
    const [dx, dz] = [pose.target.x - pose.eye.x, pose.target.z - pose.eye.z];
    const length = Math.hypot(dx, dz);
    const [sx, sz] = [(-dz / length) * STEP * frame, (dx / length) * STEP * frame];
    return {
      eye: { ...pose.eye, x: pose.eye.x + sx, z: pose.eye.z + sz },
      target: { ...pose.target, x: pose.target.x + sx, z: pose.target.z + sz },
    };
  },
  // Last, so that its crops can be made where the turn shimmered most.
  still: (pose) => pose,
};

mkdirSync("artifacts/perf/pan", { recursive: true });
const machine = await open();
const rows = [];
const cropAt: Record<string, { x: number; y: number }> = {};
const startLoad = load1();
let renderer = "";
try {
  for (const quality of QUALITIES) {
    for (const name of NAMES) {
      for (const look of LOOKS) {
        const { context, page, problems } = await newPage(machine, WIDTH, HEIGHT, { quality, frameCap: 0, reducedMotion: true });
        await page.goto(`${machine.url}?pose=${name}&pixel=${look}${process.env.EXTRA ?? ""}`);
        await page.locator("body[data-pose-ready]").waitFor({ timeout: 90_000 });
        await page.locator("body[data-props]").waitFor({ state: "attached" });
        renderer = await page.evaluate(() => window.__perf.renderer());
        assertRealGpu(renderer);
        await page.waitForTimeout(1500);
        const canvas = await page.locator("#view").evaluate((c: HTMLCanvasElement) => `${c.width}x${c.height}`);
        for (const [move, at] of Object.entries(MOVES).filter(([m]) => ONLY.includes(m))) {
          const frames: Float32Array[] = [];
          const count = move === "still" ? STILL : FRAMES;
          const before = load1();
          for (let frame = 0; frame < count; frame++) {
            await page.evaluate((pose) => new Promise<void>((done) => {
              window.__sim!.lookFrom(pose);
              // Two frames: one that draws the new view, one so that it is on screen.
              requestAnimationFrame(() => requestAnimationFrame(() => done()));
            }), at(POSES[name]!, frame));
            const png = await page.screenshot({ clip: { x: 0, y: 0, width: WIDTH, height: KEPT } });
            if (name === NAMES[0] && quality === QUALITIES[0] && move !== "still") {
              writeFileSync(`artifacts/perf/pan/${move}-${look}-${String(frame).padStart(3, "0")}.png`, png);
            }
            frames.push(readPng(png).luma);
          }
          const mask = edgeMask(frames[0]!, WIDTH);
          const edges = shimmer(frames, mask);
          // Per-frame counts of visibly changed pixels, saved so that a reviewer can see the control frame by frame.
          const perFrame = frames.slice(1).map((f, k) => {
            let n = 0;
            for (let i = 0; i < f.length; i++) if (Math.abs(f[i]! - frames[k]![i]!) > 16) n++;
            return n;
          });
          rows.push({
            pose: name, quality, look, move, canvas, frames: count, load: before, ...shimmer(frames),
            edgePixels: Math.round((mask.reduce((a, v) => a + v, 0) / mask.length) * 1e4) / 100,
            edgeChanging: edges.changing, edgeFlickering: edges.flickering, edgeMeanChange: edges.meanChange, perFrame,
          });
          if (quality === QUALITIES[0] && (move === "turn" || move === "still")) {
            // The 128x72 block with the most flicker in the turn; the control is cropped at the same place.
            const marks = flickerMap(frames);
            let best = { x: 0, y: 0, n: -1 };
            if (move === "turn") {
              for (let y = 0; y + 72 <= KEPT; y += 24) {
                for (let x = 0; x + 128 <= WIDTH; x += 32) {
                  let n = 0;
                  for (let j = 0; j < 72; j++) for (let i = 0; i < 128; i++) n += marks[(y + j) * WIDTH + x + i]! > 0 ? 1 : 0;
                  if (n > best.n) best = { x, y, n };
                }
              }
              cropAt[`${name}-${look}`] = best;
            }
            const where = cropAt[`${name}-${look}`] ?? best;
            mkdirSync(SAVE, { recursive: true });
            writeFileSync(`${SAVE}/${GPU}-${name}-${look}-${move}.png`, annotatedCrop(frames[0]!, WIDTH, { ...where, w: 128, h: 72 }, 4, marks));
          }
          console.error(`${name} ${quality} look ${look} ${move}: done, load ${load1()}`);
          await page.evaluate((pose) => window.__sim!.lookFrom(pose), POSES[name]!);
        }
        if (problems.length) console.error(problems.join("\n"));
        await context.close();
      }
    }
  }
} finally {
  await machine.close();
}

console.log(`\n## Camera-move stability (${renderer}), ${WIDTH}x${HEIGHT}\n`);
console.log("| Pose | Quality | Move | Look | Canvas | Frames | Mean change /255 | Pixels stepping, % | Pixels flickering, % | Load |");
console.log("|---|---|---|---|---|---:|---:|---:|---:|---:|");
for (const r of rows) {
  console.log(`| ${r.pose} | ${r.quality} | ${r.move} | ${r.look} | ${r.canvas} | ${r.frames} | ${r.meanChange} | ${r.changing} | ${r.flickering} | ${r.load} |`);
}
console.log("\nMeans over the poses:\n");
console.log("| Quality | Move | Look | Mean change /255 | Pixels stepping, % | Pixels flickering, % |");
console.log("|---|---|---|---:|---:|---:|");
for (const quality of QUALITIES) {
  for (const move of Object.keys(MOVES).filter((m) => ONLY.includes(m))) {
    for (const look of LOOKS) {
      const mine = rows.filter((r) => r.quality === quality && r.move === move && r.look === look);
      const mean = (key: "meanChange" | "changing" | "flickering"): string => (mine.reduce((s, r) => s + r[key], 0) / mine.length).toFixed(3);
      console.log(`| ${quality} | ${move} | ${look} | ${mean("meanChange")} | ${mean("changing")} | ${mean("flickering")} |`);
    }
  }
}
writeFileSync(`artifacts/perf/pan-${GPU}.json`, JSON.stringify({ renderer, rows }, null, 2));
mkdirSync(SAVE, { recursive: true });
writeFileSync(`${SAVE}/${GPU}-metrics.json`, JSON.stringify({
  renderer, width: WIDTH, kept: KEPT, frames: FRAMES, still: STILL, load: { start: startLoad, end: load1() }, rows,
}));
