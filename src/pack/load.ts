import { startStage } from "../core/perf.ts";
import type { PropsFile } from "../render/props/schema.ts";
import type { WorldData } from "../world/types.ts";
import { downloadCampus, type DownloadOptions } from "./campusData.ts";
import type { DecodeRequest, DecodeResponse } from "./decode.worker.ts";
import { LoadError } from "./fetchBytes.ts";
import type { Manifest } from "./schema.ts";

export interface LoadedWorld {
  world: WorldData;
  manifest: Manifest;
  props: PropsFile | null;
  propsError: Error | null;
}

export async function loadWorld(options: DownloadOptions & { onDownloaded?: () => void } = {}): Promise<LoadedWorld> {
  const endFetch = startStage("fetch");
  const { manifest, pack, props, propsError } = await downloadCampus(options);
  endFetch();
  options.onDownloaded?.();

  const endDecode = startStage("decode");
  const worker = new Worker(new URL("./decode.worker.ts", import.meta.url), { type: "module" });
  try {
    const response = await new Promise<DecodeResponse>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<DecodeResponse>) => resolve(event.data);
      worker.onerror = (event) => reject(new LoadError(event.message || "The decode worker failed to start"));
      const request: DecodeRequest = { bytes: pack, manifest };
      worker.postMessage(request, [pack.buffer]);
    });
    if (!response.ok) throw new LoadError(response.error);
    return { world: response.world, manifest, props, propsError };
  } finally {
    worker.terminate();
    endDecode();
  }
}
