import { describe, expect, it, vi } from "vitest";
import { AnalyticsBatcher } from "../src/analytics/batcher.ts";
import { ANALYTICS_SCHEMA_VERSION } from "../src/analytics/types.ts";

function event(name: string) {
  return {
    id: `id-${name}`,
    name,
    schemaVersion: ANALYTICS_SCHEMA_VERSION,
    time: 1,
    sessionId: "session-test-0001",
    appVersion: "0",
    category: "funnel",
    props: {},
  };
}

describe("analytics batcher", () => {
  it("batches and posts off the call stack", async () => {
    const posts: unknown[] = [];
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      posts.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 202 });
    }) as unknown as typeof fetch;
    const batcher = new AnalyticsBatcher({
      endpoint: "/api/analytics/collect",
      flushMs: 10,
      fetchImpl,
      now: () => 1000,
    });
    batcher.enqueue(event("visit"), true);
    batcher.enqueue(event("load_started"), true);
    expect(fetchImpl).not.toHaveBeenCalled();
    await batcher.flush();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(posts[0]).toMatchObject({ traffic: "public", events: [{ name: "visit" }, { name: "load_started" }] });
  });

  it("drops the batch when the collector is down", async () => {
    const onDrop = vi.fn();
    const fetchImpl = vi.fn(async () => new Response(null, { status: 503 })) as unknown as typeof fetch;
    const batcher = new AnalyticsBatcher({
      endpoint: "/api/analytics/collect",
      maxRetries: 0,
      fetchImpl,
      onDrop,
    });
    batcher.enqueue(event("visit"), true);
    await batcher.flush();
    expect(onDrop).toHaveBeenCalledWith(1, "collector-503");
  });

  it("stopAndClear refuses further events", async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 202 })) as unknown as typeof fetch;
    const batcher = new AnalyticsBatcher({ endpoint: "/api/analytics/collect", fetchImpl });
    batcher.stopAndClear();
    batcher.enqueue(event("visit"), true);
    await batcher.flush();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
