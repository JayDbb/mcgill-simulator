import { startStage } from "../core/perf.ts";
import { sliced } from "../core/slice.ts";
import { landmarkSplit, mergeTransfers, type LandmarkTransfer } from "../render/landmarks/build.ts";
import type { CullCache } from "../render/landmarks/cullCache.ts";
import type { PropsFile } from "../render/props/schema.ts";
import type { WorldData } from "../world/types.ts";
import { downloadCampus, type DownloadOptions } from "./campusData.ts";
import type { DecodeRequest, DecodeResponse } from "./decode.worker.ts";
import { awaitLandmarks, landmarkTimeoutMs } from "./workerReply.ts";
import { LoadError } from "./fetchBytes.ts";
import type { Manifest } from "./schema.ts";

export interface LoadedWorld {
  world: WorldData;
  manifest: Manifest;
  props: PropsFile | null;
  propsError: Error | null;
  /**
   * With `options.landmarks`: the landmarks, built by workers while this thread goes on. It resolves to null
   * if they could not be built there, and the caller builds them itself then.
   */
  landmarks: Promise<LandmarkTransfer | null> | null;
}

export interface LoadOptions extends DownloadOptions {
  onDownloaded?: () => void;
  /** Build the landmarks in workers too; the cull cache is waited for before they start. */
  landmarks?: { cullCache: Promise<CullCache | null> };
}

/** Runs one worker that only builds part of the landmarks; null if it fails or is silent too long. */
function landmarkWorker(request: DecodeRequest, label: string): Promise<LandmarkTransfer | null> {
  const worker = new Worker(new URL("./decode.worker.ts", import.meta.url), { type: "module" });
  const reply = awaitLandmarks(worker, landmarkTimeoutMs(), label);
  worker.postMessage(request);
  return reply;
}

/** The world is needed to start at all: a decode worker that is silent this long is an error, not a wait for ever. */
const WORLD_TIMEOUT_MS = 90_000;

export async function loadWorld(options: LoadOptions = {}): Promise<LoadedWorld> {
  const endFetch = startStage("fetch");
  const { manifest, pack, props, propsError } = await downloadCampus(options);
  endFetch();
  options.onDownloaded?.();
  const cullCache = options.landmarks ? await options.landmarks.cullCache : null;

  const endDecode = startStage("decode");
  const worker = new Worker(new URL("./decode.worker.ts", import.meta.url), { type: "module" });
  let landmarks: Promise<LandmarkTransfer | null> | null = null;
  let onWorld: ((message: DecodeResponse) => void) | null = null;
  const world = new Promise<DecodeResponse>((resolve, reject) => {
    const timer = setTimeout(() => reject(new LoadError("The decode worker did not answer")), WORLD_TIMEOUT_MS);
    onWorld = (message) => {
      clearTimeout(timer);
      resolve(message);
    };
    worker.onerror = (event) => {
      clearTimeout(timer);
      reject(new LoadError(event.message || "The decode worker failed to start"));
    };
  });
  const asked = options.landmarks;
  try {
    const split = landmarkSplit();
    if (asked) {
      // Two workers share the landmarks: this one (it decodes the world as well) builds the first part, the
      // second the rest. Their parts are joined here, in turns; if either fails or is silent, this thread builds them.
      const first = awaitLandmarks(worker, landmarkTimeoutMs(), "1", (message) => onWorld?.(message));
      const second = landmarkWorker({ bytes: pack, manifest, landmarks: { cullCache, part: { from: split, to: Infinity }, only: true } }, "2");
      landmarks = Promise.all([first, second]).then(([a, b]) => (a && b ? sliced(mergeTransfers(a, b)) : null));
    } else {
      worker.onmessage = (event: MessageEvent<DecodeResponse>) => onWorld?.(event.data);
    }
    const request: DecodeRequest = {
      bytes: pack, manifest, ...(asked ? { landmarks: { cullCache, part: { from: 0, to: split } } } : {}),
    };
    worker.postMessage(request, asked ? [] : [pack.buffer]);
    const response = await world;
    if (!response.ok) throw new LoadError(response.error);
    return { world: response.world, manifest, props, propsError, landmarks };
  } finally {
    // With landmarks the worker is ended when it has sent them (or failed, or timed out).
    if (!asked) worker.terminate();
    endDecode();
  }
}
