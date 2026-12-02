/**
 * Which browser console messages the browser tools (smoke, session, exit route) may ignore.
 * Everything not matched here counts as a problem. Every pattern covers a whole message.
 */
import type { Browser } from "playwright-core";

/**
 * The driver warning SwiftShader logs when the canvas is read back, in the two forms seen in
 * headless Chrome: plain, and the last one Chrome prints. Only the context address varies.
 */
const STALL = /^\[\.WebGL-0x[0-9a-f]+\]GL Driver Message \(OpenGL, Performance, GL_CLOSE_PATH_NV, High\): GPU stall due to ReadPixels(?: \(this message will no longer repeat\))?$/;

/** True only for that warning on SwiftShader; on any other GPU a stall is a problem. */
export function isSwiftShaderStall(type: string, text: string, renderer: string): boolean {
  return renderer.includes("SwiftShader") && type === "warning" && STALL.test(text);
}

/** The unmasked WebGL renderer name, read on a page of its own. */
export async function webglRenderer(browser: Browser): Promise<string> {
  const page = await browser.newPage();
  try {
    return await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2")!;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    });
  } finally {
    await page.close();
  }
}

/** A console error that a page is expected to log because a test broke one of its files. */
export interface ExpectedError {
  text: RegExp;
  /** The console message type; an error unless it says otherwise. */
  type?: "warning";
  /** For Chrome's own resource errors, whose text does not name the file: the exact address. */
  url?: string;
}

// The app logs the thrown Error, so after the message come only stack frames. The class name and
// the asset names in the frames are minified and change with each build.
const ADDRESS = /https?:\/\/[^\s()]+:\d+:\d+/.source;
const FRAME = ` {4}at (?:async )?(?:[\\w$.]+ \\(${ADDRESS}\\)|${ADDRESS}|Promise\\.all \\(index \\d+\\))`;
const literal = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const appError = (message: string): ExpectedError =>
  ({ text: new RegExp(`^[\\w$]+: ${literal(message)}(?:\\n${FRAME})+$`) });
const notFound = (url: string): ExpectedError =>
  ({ text: /^Failed to load resource: the server responded with a status of 404 \(Not Found\)$/, url });

/** The two landmark workers (src/pack/workerReply.ts) each report the corrupt pack once and build their landmarks on the page. */
const landmarkWorkerWarnings = (): ExpectedError[] => [1, 2].map((worker) => ({
  type: "warning" as const,
  text: new RegExp(`^${literal(`Landmark worker ${worker}: World pack does not match its manifest. Rebuild with: npm run data:build; building those landmarks here.`)}$`),
}));

/** What the smoke pages with a deliberately broken or missing file log; `base` ends in "/". */
export const expectedFailures = {
  corruptPack: (): ExpectedError[] =>
    [appError("World pack does not match its manifest. Rebuild with: npm run data:build"), ...landmarkWorkerWarnings()],
  missingPack: (base: string): ExpectedError[] => [
    notFound(`${base}data/pack/world.pack.gz`),
    appError("Could not load data/pack/world.pack.gz (HTTP 404). Reload to try again."),
  ],
  missingProps: (base: string): ExpectedError[] => [
    notFound(`${base}data/props.json`),
    appError("Could not load data/props.json (HTTP 404). Reload to try again."),
  ],
};

/**
 * The problem a console message stands for, or null if it may be ignored. Each expected error is
 * allowed once: its entry is removed from `expected`, so a repeat is a problem.
 */
export function consoleProblem(
  message: { type: string; text: string; url: string },
  renderer: string,
  expected: ExpectedError[] = [],
): string | null {
  const { type, text, url } = message;
  if (type !== "error" && type !== "warning") return null;
  if (isSwiftShaderStall(type, text, renderer)) return null;
  const found = expected.findIndex((e) => (e.type ?? "error") === type && e.text.test(text) && (e.url === undefined || e.url === url));
  if (found >= 0) {
    expected.splice(found, 1);
    return null;
  }
  return `console ${type}: ${text}`;
}
