import { startStage } from "../core/perf.ts";
import type { WorldData } from "../world/types.ts";
import type { DecodeRequest, DecodeResponse } from "./decode.worker.ts";
import type { Manifest } from "./schema.ts";

async function get(url: string): Promise<Response> {
  const response = await fetch(url, { cache: "no-cache" });
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  return response;
}

export async function loadWorld(base = "data/pack/"): Promise<{ world: WorldData; manifest: Manifest }> {
  const endFetch = startStage("fetch");
  const manifest = (await (await get(`${base}manifest.json`)).json()) as Manifest;
  const bytes = new Uint8Array(await (await get(base + manifest.pack.file)).arrayBuffer());
  endFetch();

  const endDecode = startStage("decode");
  const worker = new Worker(new URL("./decode.worker.ts", import.meta.url), { type: "module" });
  try {
    const response = await new Promise<DecodeResponse>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<DecodeResponse>) => resolve(event.data);
      worker.onerror = (event) => reject(new Error(event.message || "The decode worker failed to start"));
      const request: DecodeRequest = { bytes, manifest };
      worker.postMessage(request, [bytes.buffer]);
    });
    if (!response.ok) throw new Error(response.error);
    return { world: response.world, manifest };
  } finally {
    worker.terminate();
    endDecode();
  }
}
