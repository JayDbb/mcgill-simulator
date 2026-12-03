/** Serve the Vite `dist/` build from the same process as the API (INF-306.4). */
import { createReadStream, existsSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".gz": "application/gzip",
  ".map": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
};

function safePath(root: string, urlPath: string): string | null {
  const decoded = decodeURIComponent(urlPath.split("?")[0] ?? "/");
  const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const full = resolve(root, relative);
  const rootWithSep = root.endsWith(sep) ? root : root + sep;
  if (full !== root && !full.startsWith(rootWithSep)) return null;
  return full;
}

/** True when the request was answered (including 404 for missing assets with an extension). */
export function tryServeStatic(
  root: string | undefined,
  request: IncomingMessage,
  response: ServerResponse,
): boolean {
  if (!root || request.method !== "GET" && request.method !== "HEAD") return false;
  const target = request.url ?? "/";
  if (target.startsWith("/api/") || target.startsWith("/api?")) return false;

  const path = safePath(root, target);
  if (!path) {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("bad path");
    return true;
  }

  let file = path;
  if (!existsSync(file) || !statSync(file).isFile()) {
    const urlPath = decodeURIComponent((request.url ?? "/").split("?")[0] ?? "/");
    // FEAT-308 moderator dashboard (pretty URL → static HTML).
    // /admin alone used to fall through to the API and return {"error":"unauthorized"}.
    if (
      urlPath === "/admin" ||
      urlPath === "/admin/" ||
      urlPath === "/admin/analytics" ||
      urlPath === "/admin/analytics/"
    ) {
      const dashboard = join(root, "admin/analytics.html");
      if (existsSync(dashboard) && statSync(dashboard).isFile()) file = dashboard;
    }
    if (!existsSync(file) || !statSync(file).isFile()) {
      // Only the site root falls back to index.html; odd targets stay for the API.
      if (urlPath === "/" || urlPath === "") {
        const index = join(root, "index.html");
        if (!existsSync(index)) return false;
        file = index;
      } else if (
        extname(file) ||
        urlPath === "/admin" ||
        urlPath === "/admin/" ||
        urlPath === "/admin/analytics" ||
        urlPath === "/admin/analytics/"
      ) {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("not found");
        return true;
      } else {
        return false;
      }
    }
  }

  const type = TYPES[extname(file).toLowerCase()] ?? "application/octet-stream";
  const size = statSync(file).size;
  response.writeHead(200, {
    "Content-Type": type,
    "Content-Length": size,
    "Cache-Control": extname(file) === ".html" ? "no-cache" : "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });
  if (request.method === "HEAD") {
    response.end();
    return true;
  }
  createReadStream(file).pipe(response);
  return true;
}

export function resolveStaticRoot(envValue: string | undefined, cwd = process.cwd()): string | undefined {
  if (envValue === "") return undefined;
  const root = resolve(cwd, envValue || "dist");
  return existsSync(join(root, "index.html")) ? normalize(root) : undefined;
}
