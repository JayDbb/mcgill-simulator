/** FEAT-308.7: analytics consent. Opting out never blocks the campus. */
import type { AnalyticsConsent } from "./types.ts";

const STORAGE_KEY = "mcgill.analytics.consent.v1";
const VISITOR_KEY = "mcgill.analytics.visitor.v1";

function storage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

export function readConsent(): AnalyticsConsent {
  const raw = storage()?.getItem(STORAGE_KEY);
  if (raw === "allowed" || raw === "denied") return raw;
  return "unset";
}

export function writeConsent(next: AnalyticsConsent): void {
  const s = storage();
  if (!s) return;
  if (next === "unset") s.removeItem(STORAGE_KEY);
  else s.setItem(STORAGE_KEY, next);
  if (next === "denied") s.removeItem(VISITOR_KEY);
}

/** Stable anonymous id only when consent is allowed. Not a fingerprint. */
export function visitorIdForConsent(consent: AnalyticsConsent): string | undefined {
  if (consent !== "allowed") return undefined;
  const s = storage();
  if (!s) return undefined;
  let id = s.getItem(VISITOR_KEY);
  if (!id || !/^[A-Za-z0-9_-]{16,64}$/.test(id)) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    try {
      s.setItem(VISITOR_KEY, id);
    } catch {
      return undefined;
    }
  }
  return id;
}
