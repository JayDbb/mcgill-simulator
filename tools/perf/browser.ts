/** Starting the production build in the installed Chrome on a real GPU, and what the machine is doing. */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { loadavg } from "node:os";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import { preview } from "vite";
import { installProbe } from "./probe.ts";

/** PRIME render offload: asks a Linux hybrid laptop for the NVIDIA card. */
const NVIDIA: Record<string, string> = {
  __NV_PRIME_RENDER_OFFLOAD: "1",
  __GLX_VENDOR_LIBRARY_NAME: "nvidia",
  __EGL_VENDOR_LIBRARY_FILENAMES: "/usr/share/glvnd/egl_vendor.d/10_nvidia.json",
};

export const GPU = process.env.GPU === "nvidia" ? "nvidia" : "intel";
/**
 * No window opens unless HEADED=1 asks for one, so a run does not interrupt whoever is at the
 * machine. Headless Chrome still draws on the real GPU, but paces frames at 60 Hz and does not put
 * them on a screen. A headed run is paced by the real display, for frame pacing on the screen.
 */
export const HEADLESS = process.env.HEADED !== "1";

export interface Machine {
  browser: Browser;
  url: string;
  close(): Promise<void>;
}

export async function open(): Promise<Machine> {
  // PERF_DIST serves another build (a before and an after side by side), `dist` by default.
  const server = await preview({
    ...(process.env.PERF_DIST ? { build: { outDir: process.env.PERF_DIST } } : {}),
    preview: { port: Number(process.env.PERF_PORT ?? 0), strictPort: false }, logLevel: "warn",
  });
  const browser = await chromium.launch({
    channel: "chrome",
    headless: HEADLESS,
    env: { ...(process.env as Record<string, string>), ...(GPU === "nvidia" ? NVIDIA : {}) },
    args: [
      // In a headed window the offloaded card only comes through ANGLE's EGL backend; with plain
      // `gl` Chrome falls back to software there.
      "--ignore-gpu-blocklist", `--use-angle=${GPU === "nvidia" && !HEADLESS ? "gl-egl" : "gl"}`, "--enable-precise-memory-info",
      // A covered or unfocused window must keep drawing at full rate.
      "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-background-timer-throttling",
    ],
  });
  return {
    browser,
    url: server.resolvedUrls!.local[0]!,
    async close() {
      await browser.close();
      await server.close();
    },
  };
}

export interface Opened {
  context: BrowserContext;
  page: Page;
  problems: string[];
}

/** A fresh page (empty cache and storage) with the probe in it and the given display settings. */
export async function newPage(
  machine: Machine, width: number, height: number, display: Record<string, unknown>,
): Promise<Opened> {
  const context = await machine.browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") problems.push(`console ${m.type()}: ${m.text()}`);
  });
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("crash", () => problems.push("page crashed"));
  await page.addInitScript(installProbe);
  await page.addInitScript((value) => {
    localStorage.setItem("mcgill.display.v1", value);
  }, JSON.stringify(display));
  return { context, page, problems };
}

/** Loads the game and presses Play. Returns milliseconds from navigation to an enabled Play button. */
export async function play(page: Page, url: string): Promise<number> {
  await page.goto(url);
  const ready = await page.waitForFunction(() => {
    const button = document.getElementById("play") as HTMLButtonElement | null;
    return !!button && !button.disabled && performance.now();
  }, undefined, { timeout: 120_000, polling: "raf" });
  const playReady = (await ready.jsonValue()) as number;
  await page.locator("#play").click();
  await page.locator("#minimap").waitFor({ state: "visible", timeout: 30_000 });
  await page.locator("body[data-props]").waitFor({ state: "attached", timeout: 60_000 });
  // The title-to-play camera ease.
  await page.waitForTimeout(1500);
  return playReady;
}

export function assertRealGpu(renderer: string): void {
  if (/swiftshader|llvmpipe|softpipe|software/i.test(renderer)) {
    throw new Error(`Software renderer (${renderer}): its timings are not performance evidence`);
  }
  if ((GPU === "nvidia") !== /nvidia/i.test(renderer)) throw new Error(`Asked for ${GPU}, got ${renderer}`);
}

export const load1 = (): number => Math.round(loadavg()[0]! * 100) / 100;

function command(file: string, args: string[]): string | null {
  try {
    return execFileSync(file, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

export const powerProfile = (): string => command("powerprofilesctl", ["get"]) ?? "unknown";

/** The Intel GPU's actual clock in MHz (Linux sysfs). Timings at different clocks do not compare. */
export function intelClockMhz(): number | null {
  try {
    for (const card of readdirSync("/sys/class/drm")) {
      try {
        return Number(readFileSync(`/sys/class/drm/${card}/gt_act_freq_mhz`, "utf8"));
      } catch {
        // Another card, or not a card.
      }
    }
  } catch {
    // Not Linux.
  }
  return null;
}

/** The desktop's own processes also show our window, so their GPU time is part of the measurement. */
const COMPOSITOR = /^(Xorg|Xwayland|gnome-shell|mutter|kwin)/;

/** Intel render-engine nanoseconds used so far by each client of other programs (Linux fdinfo). */
function foreignGpuTime(): Map<string, number> {
  const parent = (pid: string): string => {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]!;
  };
  const ours = (pid: string): boolean => {
    for (let at = pid; at !== "0" && at !== "1"; at = parent(at)) if (at === String(process.pid)) return true;
    return false;
  };
  const used = new Map<string, number>();
  let pids: string[];
  try {
    pids = readdirSync("/proc").filter((name) => /^\d+$/.test(name));
  } catch {
    return used;
  }
  for (const pid of pids) {
    try {
      let skip: boolean | null = null;
      for (const fd of readdirSync(`/proc/${pid}/fdinfo`)) {
        const info = readFileSync(`/proc/${pid}/fdinfo/${fd}`, "utf8");
        const ns = info.match(/^drm-engine-render:\s*(\d+) ns/m);
        const client = info.match(/^drm-client-id:\s*(\d+)/m);
        if (!ns || !client) continue;
        skip ??= COMPOSITOR.test(readFileSync(`/proc/${pid}/comm`, "utf8")) || ours(pid);
        if (!skip) used.set(client[1]!, Number(ns[1]));
      }
    } catch {
      // Gone, or not ours to read.
    }
  }
  return used;
}

/**
 * Call, then call the result: the share in percent of the Intel GPU that other programs used in
 * between. Only processes this user may inspect are seen, and only drivers that report engine time.
 */
export function watchForeignGpu(): () => number {
  const before = foreignGpuTime();
  const began = process.hrtime.bigint();
  return () => {
    let ns = 0;
    for (const [client, now] of foreignGpuTime()) ns += Math.max(0, now - (before.get(client) ?? now));
    return Math.round((ns / Number(process.hrtime.bigint() - began)) * 1000) / 10;
  };
}

/** Memory in use on the NVIDIA card in MiB, over everything running on it. */
export function nvidiaMemory(): number | null {
  const value = command("nvidia-smi", ["--query-gpu=memory.used", "--format=csv,noheader,nounits"]);
  return value === null ? null : Number(value);
}
