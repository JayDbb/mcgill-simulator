/** SEC-302.3: whether the player turned online features on, and which local server to use. Off by default. */
const STORAGE_KEY = "mcgill.social.v1";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export interface SocialConfig {
  enabled: boolean;
  /** A loopback origin, or empty. */
  serverUrl: string;
}

export function isLoopbackHost(hostname: string): boolean {
  return LOOPBACK_HOSTS.has(hostname);
}

/** The origin of a server on this computer, or null. Nothing else may be contacted. */
export function loopbackOrigin(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!isLoopbackHost(url.hostname) || url.username || url.password) return null;
  if (url.pathname !== "/" || url.search || url.hash) return null;
  return url.origin;
}

/**
 * INF-306.8: presence origin for this page.
 * Hosted pages use only their own origin. Localhost keeps the loopback field.
 * Any other configured URL is refused.
 */
export function pagePresenceOrigin(
  hostname: string,
  pageOrigin: string,
  configuredUrl: string,
): string | null {
  if (isLoopbackHost(hostname)) return loopbackOrigin(configuredUrl);
  let url: URL;
  try {
    url = new URL(pageOrigin);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.hostname !== hostname) return null;
  return url.origin;
}

export function loadSocialConfig(): SocialConfig {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<SocialConfig> | null;
    // Checked again on every load: stored values are not trusted.
    const serverUrl = typeof saved?.serverUrl === "string" ? (loopbackOrigin(saved.serverUrl) ?? "") : "";
    return { enabled: saved?.enabled === true && serverUrl !== "", serverUrl };
  } catch {
    return { enabled: false, serverUrl: "" };
  }
}

export function saveSocialConfig(config: SocialConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // The choice still applies to this page.
  }
}
