/** FEAT-308.2: off-frame batching with bounded retries. Never one request per frame. */
import type { AnalyticsEventEnvelope } from "./types.ts";

export interface BatcherOptions {
  /** Absolute URL or path. Empty disables sending. */
  endpoint: string;
  flushMs?: number;
  maxBatch?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
  /** Called when a batch is dropped after retries or a hard refusal. */
  onDrop?: (count: number, reason: string) => void;
}

interface Queued {
  event: AnalyticsEventEnvelope;
  includeInPublic: boolean;
}

export class AnalyticsBatcher {
  private readonly queue: Queued[] = [];
  private readonly flushMs: number;
  private readonly maxBatch: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;
  private readonly onDrop?: (count: number, reason: string) => void;
  private endpoint: string;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private flushing = false;
  private stopped = false;
  private traffic: string = "public";

  constructor(options: BatcherOptions) {
    this.endpoint = options.endpoint;
    this.flushMs = options.flushMs ?? 4000;
    this.maxBatch = options.maxBatch ?? 40;
    this.maxRetries = options.maxRetries ?? 2;
    this.fetchImpl = options.fetchImpl ?? fetch.bind(globalThis);
    this.now = options.now ?? Date.now;
    this.onDrop = options.onDrop;
  }

  setEndpoint(endpoint: string): void {
    this.endpoint = endpoint;
  }

  setTraffic(traffic: string): void {
    this.traffic = traffic;
  }

  enqueue(event: AnalyticsEventEnvelope, includeInPublic: boolean): void {
    if (this.stopped || !this.endpoint) return;
    this.queue.push({ event, includeInPublic });
    if (this.queue.length >= this.maxBatch) this.schedule(0);
    else this.schedule(this.flushMs);
  }

  /** Stop accepting and drop the queue (opt-out). */
  stopAndClear(): void {
    this.stopped = true;
    this.queue.length = 0;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  resume(): void {
    this.stopped = false;
  }

  async flush(): Promise<void> {
    if (this.flushing || this.stopped || !this.endpoint || this.queue.length === 0) return;
    this.flushing = true;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const batch = this.queue.splice(0, this.maxBatch);
    try {
      await this.send(batch, 0);
    } finally {
      this.flushing = false;
      if (this.queue.length > 0) this.schedule(this.flushMs);
    }
  }

  private schedule(ms: number): void {
    if (this.timer !== null || this.stopped) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, ms);
    // Do not keep the process/tab alive for analytics alone.
    const t = this.timer as unknown as { unref?: () => void };
    t.unref?.();
  }

  private async send(batch: Queued[], attempt: number): Promise<void> {
    try {
      const response = await this.fetchImpl(this.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          traffic: this.traffic,
          sentAt: this.now(),
          events: batch.map((q) => ({
            ...q.event,
            includeInPublic: q.includeInPublic,
          })),
        }),
        keepalive: true,
      });
      if (response.status === 503 || response.status === 404) {
        this.onDrop?.(batch.length, `collector-${response.status}`);
        return;
      }
      if (!response.ok) {
        if (attempt < this.maxRetries) {
          await delay(250 * (attempt + 1));
          return this.send(batch, attempt + 1);
        }
        this.onDrop?.(batch.length, `http-${response.status}`);
      }
    } catch {
      if (attempt < this.maxRetries) {
        await delay(250 * (attempt + 1));
        return this.send(batch, attempt + 1);
      }
      this.onDrop?.(batch.length, "network");
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
