/**
 * FEAT-301.6: optional title-screen count from GET /api/mp/status.
 * Only contacts a loopback origin when online features are enabled.
 * Failed or disabled status never shows a placeholder count (SPEC §8.1).
 */
import { loadSocialConfig, loopbackOrigin } from "./social/config.ts";
import type { MpStatus } from "../net/protocol.ts";

export interface TitleOnlineSnapshot {
  enabled: boolean;
  online: number;
}

/** Fetch once; never throws. Returns null when social is off, unreachable, or disabled. */
export async function fetchTitleOnline(
  fetchImpl: typeof fetch = fetch,
): Promise<TitleOnlineSnapshot | null> {
  const config = loadSocialConfig();
  if (!config.enabled) return null;
  const origin = loopbackOrigin(config.serverUrl);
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
