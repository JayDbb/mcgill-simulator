import { describe, expect, it } from "vitest";
import { ANALYTICS_EVENTS, ANALYTICS_EVENT_SET, ANALYTICS_SCHEMA_VERSION } from "../src/analytics/types.ts";
import { parseCollectBody } from "../server/analytics/collect.ts";

describe("analytics schema", () => {
  it("lists snake_case event names only once", () => {
    expect(ANALYTICS_SCHEMA_VERSION).toBe(1);
    expect(ANALYTICS_EVENTS.length).toBe(ANALYTICS_EVENT_SET.size);
    for (const name of ANALYTICS_EVENTS) {
      expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });

  it("accepts a valid batch and drops unknown names", () => {
    const now = Date.UTC(2026, 11, 2, 12);
    const result = parseCollectBody(
      {
        traffic: "public",
        events: [
          {
            id: "e1",
            name: "visit",
            schemaVersion: 1,
            time: now,
            sessionId: "session-abcd-1234",
            appVersion: "0",
            category: "funnel",
            props: {},
          },
          {
            id: "e2",
            name: "not_a_real_event",
            schemaVersion: 1,
            time: now,
            sessionId: "session-abcd-1234",
            appVersion: "0",
            category: "funnel",
            props: {},
          },
        ],
      },
      now,
      { country: "CA", region: "QC" },
    );
    expect(result.events).toHaveLength(1);
    expect(result.events[0]!.name).toBe("visit");
    expect(result.events[0]!.country).toBe("CA");
  });

  it("rejects empty batches after filtering", () => {
    const now = Date.now();
    expect(() => parseCollectBody({ traffic: "public", events: [{ name: "nope" }] }, now, { country: null, region: null }))
      .toThrow(/empty-batch|invalid/);
  });
});
