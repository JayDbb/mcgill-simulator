/** PERF-506: Play never waits for a landmark worker that is silent, dead, failing or late. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LandmarkTransfer } from "../src/render/landmarks/build.ts";
import { awaitLandmarks, type WorkerLike } from "../src/pack/workerReply.ts";

class FakeWorker implements WorkerLike {
  onmessage: WorkerLike["onmessage"] = null;
  onerror: WorkerLike["onerror"] = null;
  terminated = 0;
  terminate(): void {
    this.terminated++;
  }
  say(data: unknown): void {
    this.onmessage?.({ data } as MessageEvent<never>);
  }
}
const transfer = { ranges: [] } as unknown as LandmarkTransfer;

describe("awaiting a landmark worker", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("gives null after the timeout when the worker never replies, with one warning", async () => {
    const worker = new FakeWorker();
    const warn = vi.fn();
    const reply = awaitLandmarks(worker, 20_000, "2", undefined, warn);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(warn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2);
    expect(await reply).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(worker.terminated).toBe(1);
  });

  it("gives null at once, with one warning, when the worker errors", async () => {
    const worker = new FakeWorker();
    const warn = vi.fn();
    const reply = awaitLandmarks(worker, 20_000, "1", undefined, warn);
    worker.onerror?.({ message: "boom" } as ErrorEvent);
    expect(await reply).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain("boom");
  });

  it("gives null when the worker says not ok, or says its landmarks failed", async () => {
    for (const message of [{ ok: false, error: "bad pack" }, { landmarksError: "kit threw" }]) {
      const worker = new FakeWorker();
      const warn = vi.fn();
      const reply = awaitLandmarks(worker, 20_000, "1", undefined, warn);
      worker.say(message);
      expect(await reply).toBeNull();
      expect(warn).toHaveBeenCalledTimes(1);
    }
  });

  it("ignores a reply that comes after the timeout, and one that comes twice", async () => {
    const worker = new FakeWorker();
    const warn = vi.fn();
    const reply = awaitLandmarks(worker, 1000, "2", undefined, warn);
    await vi.advanceTimersByTimeAsync(1001);
    worker.say({ landmarks: transfer });
    expect(await reply).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    const quick = new FakeWorker();
    const second = awaitLandmarks(quick, 1000, "1", undefined, warn);
    quick.say({ landmarks: transfer });
    quick.say({ landmarksError: "late" });
    expect(await second).toBe(transfer);
    await vi.advanceTimersByTimeAsync(5000);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("passes the world of the decoding worker on and waits on for the landmarks", async () => {
    const worker = new FakeWorker();
    const seen: unknown[] = [];
    const reply = awaitLandmarks(worker, 1000, "1", (message) => seen.push(message), vi.fn());
    worker.say({ ok: true, world: {} });
    expect(seen).toHaveLength(1);
    worker.say({ landmarks: transfer });
    expect(await reply).toBe(transfer);
  });
});
