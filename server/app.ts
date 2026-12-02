/** Assembles the HTTP server, gateway and retention job. */
import { createServer, type Server } from "node:http";
import { openAnalytics } from "./analytics/open.ts";
import type { AnalyticsStore } from "./analytics/types.ts";
import { createApi } from "./api.ts";
import { pruneBackups } from "./backup.ts";
import type { Config } from "./config.ts";
import { Gateway, type GatewayDeps } from "./gateway.ts";
import type { Mailer } from "./mailer.ts";
import { RETENTION, RETENTION_INTERVAL_MS } from "./retention.ts";
import { tryServeStatic } from "./static.ts";
import type { Storage } from "./storage/types.ts";

export interface AppOptions extends Pick<GatewayDeps, "authTimeoutMs" | "heartbeatMs" | "matchCap"> {
  config: Config;
  storage: Storage;
  mailer: Mailer;
  now?: () => number;
  /** Injected in tests; otherwise opened from config. */
  analytics?: AnalyticsStore;
}

export interface App {
  server: Server;
  gateway: Gateway;
  runRetention(): Promise<void>;
  /** Resolves with the bound port. */
  listen(): Promise<number>;
  close(): Promise<void>;
}

export async function createApp(options: AppOptions): Promise<App> {
  const { config, storage, mailer } = options;
  const now = options.now ?? Date.now;
  const gateway = new Gateway({ ...options, now });
  const analytics = options.analytics ?? await openAnalytics(config);
  const api = createApi({
    config, storage, mailer, gateway, analytics, now, secret: config.secret, publicUrl: config.publicUrl,
  });
  const server = createServer({ maxHeaderSize: 8192, requestTimeout: 10_000, headersTimeout: 5000 }, (req, res) => {
    // Same origin as the WebSocket: static site first, then /api.
    if (tryServeStatic(config.staticRoot, req, res)) return;
    api.handle(req, res).catch((error: unknown) => {
      console.error("response failed:", (error as Error).message);
      res.destroy();
    });
  });
  server.maxConnections = config.maxConnections + 100;
  server.on("upgrade", (request, socket, head) => gateway.upgrade(request, socket, head));

  // Runs with social features off too, so data from an earlier run still expires.
  const runRetention = async (): Promise<void> => {
    await storage.runRetention(now(), RETENTION);
    pruneBackups(config.backupDir, now());
    api.prune();
    await gateway.revalidate();
  };
  let timer: NodeJS.Timeout | undefined;

  return {
    server,
    gateway,
    runRetention,
    async listen() {
      await runRetention();
      timer = setInterval(() => {
        runRetention().catch((error: unknown) => console.error("retention failed:", (error as Error).message));
      }, RETENTION_INTERVAL_MS);
      timer.unref();
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(config.port, config.host, resolve);
      });
      const address = server.address();
      return typeof address === "object" && address ? address.port : config.port;
    },
    async close() {
      clearInterval(timer);
      gateway.close();
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await analytics.close();
      await storage.close();
    },
  };
}
