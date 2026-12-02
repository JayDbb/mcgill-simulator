import type { LandmarkTransfer } from "../render/landmarks/build.ts";
import type { DecodeResponse, LandmarkResponse } from "./decode.worker.ts";

/** The part of a Worker that the load uses, so that tests can stand in for one. */
export interface WorkerLike {
  onmessage: ((event: MessageEvent<DecodeResponse | LandmarkResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  terminate(): void;
}

/**
 * How long a worker may take to send its landmarks (about a second of work on a quick machine) before the
 * main thread builds them itself: generous, and doubled on a machine with four cores or fewer. A test may set
 * `__landmarkTimeoutMs` to shorten it. A worker that is killed, runs out of memory or never answers sends
 * no error, so without this Play would wait for ever.
 */
export function landmarkTimeoutMs(): number {
  const set = (globalThis as { __landmarkTimeoutMs?: number }).__landmarkTimeoutMs;
  if (set !== undefined) return set;
  const cores = typeof navigator === "undefined" ? 8 : navigator.hardwareConcurrency || 4;
  return cores <= 4 ? 40_000 : 20_000;
}

/**
 * A promise of the worker's landmarks that settles exactly once, with null when the worker fails, answers not-ok,
 * errors, or is silent past `timeoutMs`; an answer after that is ignored. One line is warned for each failure.
 * `onMessage` sees the messages that are not about landmarks (the world of the decoding worker).
 */
export function awaitLandmarks(
  worker: WorkerLike, timeoutMs: number, label: string,
  onMessage?: (message: DecodeResponse) => void, warn: (text: string) => void = (text) => console.warn(text),
): Promise<LandmarkTransfer | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: LandmarkTransfer | null, why?: string): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (why) warn(`Landmark worker ${label}: ${why}; building those landmarks here.`);
      worker.terminate();
      resolve(value);
    };
    const timer = setTimeout(() => finish(null, `no answer in ${Math.round(timeoutMs / 1000)} s`), timeoutMs);
    worker.onmessage = (event) => {
      if (settled) return;
      const message = event.data;
      if ("landmarks" in message) finish(message.landmarks);
      else if ("landmarksError" in message) finish(null, message.landmarksError);
      else {
        onMessage?.(message);
        if (!message.ok) finish(null, message.error);
      }
    };
    worker.onerror = (event) => finish(null, event.message || "it failed");
  });
}
