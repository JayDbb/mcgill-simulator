/**
 * FEAT-302.3: profanity, spam and link controls for chat (and note text).
 */
export const CHAT_MAX_CHARS = 160;
export const CAMPUS_CHAT_LINES = 80;
export const CHAT_DEDUPE_MS = 15_000;

const LINK_PATTERN = /https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|edu|ca|io)\b/i;
const REPEAT_PATTERN = /(.)\1{6,}/u;
const BLOCKED = ["fuck", "shit", "bitch", "cunt", "nigger", "faggot", "retard"];

export type ChatReject = "empty" | "too-long" | "profanity" | "spam" | "link" | "duplicate";
export type ChatSanitizeResult = { ok: true; text: string } | { ok: false; reason: ChatReject };

export function sanitizeChat(raw: unknown, max = CHAT_MAX_CHARS): ChatSanitizeResult {
  if (typeof raw !== "string") return { ok: false, reason: "empty" };
  const text = raw.normalize("NFC").replace(/[^\P{C}\n]/gu, "").replace(/\s+/g, " ").trim();
  if (!text) return { ok: false, reason: "empty" };
  if ([...text].length > max) return { ok: false, reason: "too-long" };
  if (LINK_PATTERN.test(text)) return { ok: false, reason: "link" };
  if (REPEAT_PATTERN.test(text)) return { ok: false, reason: "spam" };
  const lower = text.toLowerCase();
  if (BLOCKED.some((word) => lower.includes(word))) return { ok: false, reason: "profanity" };
  return { ok: true, text };
}

export function dedupeChat(text: string, recent: readonly string[]): ChatSanitizeResult {
  if (recent.some((entry) => entry === text)) return { ok: false, reason: "duplicate" };
  return { ok: true, text };
}

export function pushCampusLine(lines: readonly string[], next: string, limit = CAMPUS_CHAT_LINES): string[] {
  const out = [...lines, next];
  return out.length > limit ? out.slice(out.length - limit) : out;
}

export class ChatDeduper {
  private readonly seen = new Map<string, number>();
  private readonly windowMs: number;
  constructor(windowMs = CHAT_DEDUPE_MS) {
    this.windowMs = windowMs;
  }
  accept(id: string, now = Date.now()): boolean {
    this.prune(now);
    if (this.seen.has(id)) return false;
    this.seen.set(id, now);
    return true;
  }
  prune(now = Date.now()): void {
    for (const [id, at] of this.seen) if (now - at >= this.windowMs) this.seen.delete(id);
  }
}

export class ChatRate {
  private readonly attempts = new Map<string, number[]>();
  private readonly maximum: number;
  private readonly windowMs: number;
  constructor(maximum = 5, windowMs = 10_000) {
    this.maximum = maximum;
    this.windowMs = windowMs;
  }
  take(key: string, now = Date.now()): boolean {
    const recent = (this.attempts.get(key) ?? []).filter((at) => now - at < this.windowMs);
    if (recent.length >= this.maximum) {
      this.attempts.set(key, recent);
      return false;
    }
    recent.push(now);
    this.attempts.set(key, recent);
    return true;
  }
}
