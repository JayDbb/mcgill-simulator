/** FEAT-302.3 / TEST-301.2: chat sanitization and dedupe. */
import { describe, expect, it } from "vitest";
import {
  CHAT_MAX_CHARS,
  ChatDeduper,
  ChatRate,
  dedupeChat,
  pushCampusLine,
  sanitizeChat,
} from "../src/net/chatSanitize.ts";

describe("FEAT-302.3 chat sanitize", () => {
  it("accepts plain short messages and rejects abuse", () => {
    expect(sanitizeChat("Hello campus")).toEqual({ ok: true, text: "Hello campus" });
    expect(sanitizeChat("   ").ok).toBe(false);
    expect(sanitizeChat("x".repeat(CHAT_MAX_CHARS + 1)).ok).toBe(false);
    expect(sanitizeChat("see https://evil.test")).toMatchObject({ ok: false, reason: "link" });
    expect(sanitizeChat("heyyyyyyy")).toMatchObject({ ok: false, reason: "spam" });
    expect(sanitizeChat("what the fuck")).toMatchObject({ ok: false, reason: "profanity" });
  });

  it("dedupes, caps campus history, and rate-limits", () => {
    expect(dedupeChat("hi", ["hi"])).toMatchObject({ ok: false, reason: "duplicate" });
    const lines = pushCampusLine(Array.from({ length: 80 }, (_, i) => `m${i}`), "new", 80);
    expect(lines).toHaveLength(80);
    expect(lines.at(-1)).toBe("new");
    const dedupe = new ChatDeduper(100);
    expect([dedupe.accept("1", 0), dedupe.accept("1", 50), dedupe.accept("1", 100)]).toEqual([true, false, true]);
    const rate = new ChatRate(2, 1000);
    expect([rate.take("a", 0), rate.take("a", 1), rate.take("a", 2), rate.take("a", 1000)]).toEqual([true, true, false, true]);
  });
});
