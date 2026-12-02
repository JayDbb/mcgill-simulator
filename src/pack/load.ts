import { startStage } from "../core/perf.ts";
import type { LandmarkTransfer } from "../render/landmarks/build.ts";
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
   * With `options.landmarks`: the landmarks, built by the decode worker while this thread goes on. It
   * resolves to null if the worker could not build them, and the caller builds them itself then.
   */
  landmarks: Promise<LandmarkTransfer | null> | null;
}

export interface LoadOptions extends DownloadOptions {
  onDownloaded?: () => void;
  /** Build the landmarks in the decode worker too; the cull cache is waited for before the worker starts. */
  landmarks?: { cullCache: Promise<CullCache | null> };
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
  if (options.landmarks) landmarks = new Promise((resolve) => (landmarksDone = resolve));
  let keepWorker = false;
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
      const request: DecodeRequest = { bytes: pack, manifest, ...(options.landmarks ? { landmarks: { cullCache } } : {}) };
      worker.postMessage(request, options.landmarks ? [] : [pack.buffer]);
    });
    if (!response.ok) throw new LoadError(response.error);
    // The worker stays until it has sent the landmarks.
    keepWorker = Boolean(options.landmarks);
    return { world: response.world, manifest, props, propsError, landmarks };
  } finally {
    if (!keepWorker) worker.terminate();
    endDecode();
  }
}
