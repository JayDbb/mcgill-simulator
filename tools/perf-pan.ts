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
import { shimmer } from "./perf/shimmer.ts";

const WIDTH = 1280;
const HEIGHT = 720;
/** The credits bar below this line is left out. */
const KEPT = 660;
const FRAMES = Number(process.env.FRAMES ?? 90);
const QUALITIES = (process.env.QUALITIES ?? "high,low").split(",");
const NAMES = (process.env.POSES ?? "vista,gates,path,mountain").split(",");
/** Art pixels per frame at the middle of the screen, with 360 art lines. */
const SPEED = 0.1;
const TURN = SPEED / (180 / Math.tan((EXPLORE.fov * Math.PI) / 360));
/** A sideways step in metres per frame: a slow walk (0.6 m/s at 60 frames a second). */
const STEP = 0.01;

const MOVES: Record<string, (pose: Pose, frame: number) => Pose> = {
  still: (pose) => pose,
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
};

mkdirSync("artifacts/perf/pan", { recursive: true });
const machine = await open();
const rows = [];
let renderer = "";
try {
  for (const quality of QUALITIES) {
    for (const name of NAMES) {
      for (const look of ["on", "off"]) {
        const { context, page, problems } = await newPage(machine, WIDTH, HEIGHT, { quality, frameCap: 0, reducedMotion: true });
        await page.goto(`${machine.url}?pose=${name}&pixel=${look}`);
        await page.locator("body[data-pose-ready]").waitFor({ timeout: 90_000 });
        await page.locator("body[data-props]").waitFor({ state: "attached" });
        renderer = await page.evaluate(() => window.__perf.renderer());
        assertRealGpu(renderer);
        await page.waitForTimeout(1500);
        const canvas = await page.locator("#view").evaluate((c: HTMLCanvasElement) => `${c.width}x${c.height}`);
        for (const [move, at] of Object.entries(MOVES)) {
          const frames: Float32Array[] = [];
          const count = move === "still" ? 12 : FRAMES;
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
          rows.push({ pose: name, quality, look, move, canvas, frames: count, load: before, ...shimmer(frames) });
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
  for (const move of Object.keys(MOVES)) {
    for (const look of ["on", "off"]) {
      const mine = rows.filter((r) => r.quality === quality && r.move === move && r.look === look);
      const mean = (key: "meanChange" | "changing" | "flickering"): string => (mine.reduce((s, r) => s + r[key], 0) / mine.length).toFixed(3);
      console.log(`| ${quality} | ${move} | ${look} | ${mean("meanChange")} | ${mean("changing")} | ${mean("flickering")} |`);
    }
  }
}
writeFileSync(`artifacts/perf/pan-${GPU}.json`, JSON.stringify({ renderer, rows }, null, 2));
