/**
 * ART-102.5: frame times with the pixel look on and off, in GPU-backed headless Chrome.
 * Usage: npm run build && node tools/measure-pixel.ts [finish|paced]
 *   finish: vsync and the frame-rate limit are off, and one pixel is read back after each frame.
 *           The read waits for the GPU, so the interval includes the drawing itself. Without it,
 *           the unlimited intervals did not wait for the GPU and could not tell on from off.
 *   paced:  Chrome's normal pacing and no read-back, to see whether frames are missed.
 * Both modes also time the game's own draw calls on the GPU with a timer query around its frame
 * callback. The browser's upscale and compositing are not in that number.
 * GPU=nvidia asks for the NVIDIA card of a Linux hybrid laptop (PRIME render offload).
 * Writes JSON to stdout. See data/reports/pixel-performance.md.
 */
import { loadavg } from "node:os";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { POSES } from "../src/render/poses.ts";

const mode = process.argv[2] === "paced" ? "paced" : "finish";
const ROUNDS = 3;
const WARMUP_FRAMES = 60;
const FRAMES = 300;
const SIZES = [[1280, 720], [1920, 1080]] as const;

declare global {
  interface Window {
    __probe?: { raf: typeof requestAnimationFrame; measuring: boolean; gpu: number[] };
  }
}

/** Runs in the page before the game: puts a GPU timer query around each of its frames. */
function installProbe(): void {
  const raf = window.requestAnimationFrame.bind(window);
  const probe = { raf, measuring: false, gpu: [] as number[] };
  window.__probe = probe;
  const pending: WebGLQuery[] = [];
  window.requestAnimationFrame = (callback) => raf((now) => {
    // The context is only asked for once the game has made it, so its settings are the game's.
    const gl = probe.measuring
      ? (document.getElementById("view") as HTMLCanvasElement).getContext("webgl2")
      : null;
    const timer = gl?.getExtension("EXT_disjoint_timer_query_webgl2");
    if (!gl || !timer) {
      callback(now);
      return;
    }
    while (pending[0] && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
      const done = pending.shift()!;
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) {
        probe.gpu.push(Number(gl.getQueryParameter(done, gl.QUERY_RESULT)) / 1e6);
      }
      gl.deleteQuery(done);
    }
    const query = gl.createQuery()!;
    gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    callback(now);
    gl.endQuery(timer.TIME_ELAPSED_EXT);
    pending.push(query);
  });
}

const nvidia: Record<string, string> = {
  __NV_PRIME_RENDER_OFFLOAD: "1",
  __GLX_VENDOR_LIBRARY_NAME: "nvidia",
  __EGL_VENDOR_LIBRARY_FILENAMES: "/usr/share/glvnd/egl_vendor.d/10_nvidia.json",
};

const server = await preview({ preview: { port: Number(process.env.SHOTS_PORT ?? 4340), strictPort: false }, logLevel: "warn" });
const browser = await chromium.launch({
  channel: "chrome",
  env: { ...(process.env as Record<string, string>), ...(process.env.GPU === "nvidia" ? nvidia : {}) },
  args: ["--ignore-gpu-blocklist", "--use-angle=gl", ...(mode === "finish" ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : [])],
});
const samples = new Map<string, { intervals: number[]; gpu: number[] }>();
let renderer = "";
const loadBefore = loadavg()[0]!;
try {
  for (let round = 0; round < ROUNDS; round++) {
    for (const [width, height] of SIZES) {
      for (const pose of Object.keys(POSES)) {
        // Alternate the order so that drifting background load hits both settings alike.
        for (const look of round % 2 ? ["off", "on"] : ["on", "off"]) {
          const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
          await page.addInitScript(installProbe);
          await page.goto(`${server.resolvedUrls!.local[0]}?pose=${pose}&pixel=${look}`);
          await page.locator("body[data-pose-ready]").waitFor({ timeout: 90_000 });
          const result = await page.evaluate(async ({ warmup, frames, finish }) => {
            const canvas = document.getElementById("view") as HTMLCanvasElement;
            const gl = canvas.getContext("webgl2")!;
            const info = gl.getExtension("WEBGL_debug_renderer_info");
            const probe = window.__probe!;
            const intervals = await new Promise<number[]>((resolve) => {
              const out: number[] = [];
              const texel = new Uint8Array(4);
              let seen = 0;
              let last = 0;
              const tick = (): void => {
                // This runs after the game's own frame callback, so the frame is already submitted.
                if (finish) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, texel);
                const now = performance.now();
                if (seen > warmup) out.push(now - last);
                last = now;
                seen++;
                probe.measuring = seen > warmup;
                if (out.length < frames) probe.raf(tick);
                else resolve(out);
              };
              probe.raf(tick);
            });
            return {
              intervals,
              gpu: probe.gpu.slice(),
              size: `${canvas.width}x${canvas.height}`,
              renderer: String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
            };
          }, { warmup: WARMUP_FRAMES, frames: FRAMES, finish: mode === "finish" });
          renderer = result.renderer;
          const key = `${width}x${height} ${look} (canvas ${result.size})`;
          const kept = samples.get(key) ?? { intervals: [], gpu: [] };
          kept.intervals.push(...result.intervals);
          kept.gpu.push(...result.gpu);
          samples.set(key, kept);
          await page.close();
        }
      }
    }
    console.error(`round ${round + 1}/${ROUNDS} done, load ${loadavg()[0]!.toFixed(1)}`);
  }
} finally {
  await browser.close();
  await server.close();
}

function summary(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (q: number): number => Number(sorted[Math.floor(q * (sorted.length - 1))]!.toFixed(2));
  return {
    samples: sorted.length,
    mean: Number((sorted.reduce((a, b) => a + b, 0) / sorted.length).toFixed(2)),
    median: at(0.5),
    p95: at(0.95),
    p99: at(0.99),
  };
}
const rows = [...samples].map(([key, { intervals, gpu }]) => ({
  key,
  frameMs: summary(intervals),
  // Over a 60 Hz frame, with 1 ms of slack for timer jitter.
  late: intervals.filter((v) => v > 1000 / 60 + 1).length,
  gpuMs: summary(gpu),
}));
console.log(JSON.stringify({
  mode,
  renderer,
  browser: browser.version(),
  load1: { before: loadBefore, after: loadavg()[0] },
  rows,
}, null, 2));
