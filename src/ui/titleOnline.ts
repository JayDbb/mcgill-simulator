/**
 * FEAT-301.6: optional title-screen count from GET /api/mp/status.
 * Localhost contacts a configured loopback origin when online features are on.
 * A hosted page (INF-306.8) asks its own origin only.
 * Failed or disabled status never shows a placeholder count (SPEC §8.1).
 */
import { isLoopbackHost, loadSocialConfig, loopbackOrigin, pagePresenceOrigin } from "./social/config.ts";
import type { MpStatus } from "../net/protocol.ts";

export interface TitleOnlineSnapshot {
  enabled: boolean;
  online: number;
}

/** Resolve which origin may be contacted for the title badge. */
export function titleStatusOrigin(
  hostname: string,
  pageOrigin: string,
  config = loadSocialConfig(),
): string | null {
  if (isLoopbackHost(hostname)) {
    if (!config.enabled) return null;
    return loopbackOrigin(config.serverUrl);
  }
  return pagePresenceOrigin(hostname, pageOrigin, "");
}

/** Fetch once; never throws. Returns null when social is off, unreachable, or disabled. */
export async function fetchTitleOnline(
  fetchImpl: typeof fetch = fetch,
  at: Pick<Location, "hostname" | "origin"> = location,
): Promise<TitleOnlineSnapshot | null> {
  const origin = titleStatusOrigin(at.hostname, at.origin);
  if (!origin) return null;
  try {
    const response = await fetchImpl(`${origin}/api/mp/status`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as Partial<MpStatus>;
    if (body.enabled !== true) return null;
    const online = typeof body.online === "number" && Number.isFinite(body.online)
      ? Math.max(0, Math.floor(body.online))
      : 0;
    return { enabled: true, online };
  } catch {
    return null;
  }
}

/** Live count copy, or null when the title badge must stay hidden. */
export function formatOnlineCount(
  snapshot: TitleOnlineSnapshot | null,
  t: (key: "onlineCount") => string,
): string | null {
  if (!snapshot?.enabled) return null;
  return t("onlineCount").replace("{n}", String(snapshot.online));
}
