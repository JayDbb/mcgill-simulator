/**
 * FEAT-301.6: optional title-screen count from GET /api/mp/status.
 * Only contacts a loopback origin when online features are enabled.
 */
import { loadSocialConfig, loopbackOrigin } from "./social/config.ts";
import type { MpStatus } from "../net/protocol.ts";

export interface TitleOnlineSnapshot {
  enabled: boolean;
  online: number;
  reachable: boolean;
}

/** Fetch once; never throws. Returns null when social is off or the URL is not loopback. */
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
    if (!response.ok) return { enabled: false, online: 0, reachable: false };
    const body = (await response.json()) as Partial<MpStatus>;
    return {
      enabled: body.enabled === true,
      online: typeof body.online === "number" && Number.isFinite(body.online) ? Math.max(0, Math.floor(body.online)) : 0,
      reachable: true,
    };
  } catch {
    return { enabled: false, online: 0, reachable: false };
  }
}

export function formatOnlineCount(snapshot: TitleOnlineSnapshot, t: (key: "onlineCount" | "onlineOffline") => string): string {
  if (!snapshot.reachable || !snapshot.enabled) return t("onlineOffline");
  return t("onlineCount").replace("{n}", String(snapshot.online));
}
