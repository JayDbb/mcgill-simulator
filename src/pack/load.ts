import { startStage } from "../core/perf.ts";
import { sliced } from "../core/slice.ts";
import { landmarkSplit, mergeTransfers, type LandmarkTransfer } from "../render/landmarks/build.ts";
import type { CullCache } from "../render/landmarks/cullCache.ts";
import type { PropsFile } from "../render/props/schema.ts";
import type { WorldData } from "../world/types.ts";
import { downloadCampus, type DownloadOptions } from "./campusData.ts";
import type { DecodeRequest, DecodeResponse, LandmarkResponse } from "./decode.worker.ts";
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

/** Runs one worker that builds part of the landmarks and sends them back; null if it fails. */
function landmarkWorker(request: DecodeRequest): Promise<LandmarkTransfer | null> {
  const worker = new Worker(new URL("./decode.worker.ts", import.meta.url), { type: "module" });
  return new Promise((resolve) => {
    worker.onmessage = (event: MessageEvent<DecodeResponse | LandmarkResponse>) => {
      const message = event.data;
      if ("landmarks" in message) resolve(message.landmarks);
      else if ("landmarksError" in message) {
        console.warn(`Landmarks could not be built in a worker (${message.landmarksError}); building them here.`);
        resolve(null);
      } else if (!message.ok) resolve(null);
      else return;
      worker.terminate();
    };
    worker.onerror = () => {
      resolve(null);
      worker.terminate();
    };
    worker.postMessage(request);
  });
}

export async function loadWorld(options: LoadOptions = {}): Promise<LoadedWorld> {
  const endFetch = startStage("fetch");
  const { manifest, pack, props, propsError } = await downloadCampus(options);
  endFetch();
  options.onDownloaded?.();
  const cullCache = options.landmarks ? await options.landmarks.cullCache : null;

  const endDecode = startStage("decode");
  const worker = new Worker(new URL("./decode.worker.ts", import.meta.url), { type: "module" });
  let landmarks: Promise<LandmarkTransfer | null> | null = null;
  let landmarksDone: ((value: LandmarkTransfer | null) => void) | null = null;
  let keepWorker = false;
  if (options.landmarks) {
    // Two workers share the landmarks: this one (it decodes the world as well) builds the first part, which
    // is the larger by count, and a second the rest. Their parts are joined here, in turns.
    const split = landmarkSplit();
    const first = new Promise<LandmarkTransfer | null>((resolve) => (landmarksDone = resolve));
    const second = landmarkWorker({ bytes: pack, manifest, landmarks: { cullCache, part: { from: split, to: Infinity }, only: true } });
    landmarks = Promise.all([first, second]).then(async ([a, b]) => (a && b ? sliced(mergeTransfers(a, b)) : null));
  }
  try {
    const response = await new Promise<DecodeResponse>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<DecodeResponse | LandmarkResponse>) => {
        const message = event.data;
        if ("landmarks" in message) {
          landmarksDone?.(message.landmarks);
          worker.terminate();
        } else if ("landmarksError" in message) {
          console.warn(`Landmarks could not be built in the worker (${message.landmarksError}); building them here.`);
          landmarksDone?.(null);
          worker.terminate();
        } else resolve(message);
      };
      worker.onerror = (event) => {
        landmarksDone?.(null);
        reject(new LoadError(event.message || "The decode worker failed to start"));
      };
      const request: DecodeRequest = {
        bytes: pack, manifest,
        ...(options.landmarks ? { landmarks: { cullCache, part: { from: 0, to: landmarkSplit() } } } : {}),
      };
      worker.postMessage(request, options.landmarks ? [] : [pack.buffer]);
    });
    if (!response.ok) throw new LoadError(response.error);
    // The worker stays until it has sent its landmarks.
    keepWorker = Boolean(options.landmarks);
    return { world: response.world, manifest, props, propsError, landmarks };
  } finally {
    if (!keepWorker) worker.terminate();
    endDecode();
  }
}
