import type { WorldData } from "../world/types.ts";
import { openPack } from "./openPack.ts";
import type { Manifest } from "./schema.ts";

export interface DecodeRequest {
  bytes: Uint8Array;
  manifest: Manifest;
}

export type DecodeResponse = { ok: true; world: WorldData } | { ok: false; error: string };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<DecodeRequest>) => void) | null;
  postMessage(message: DecodeResponse, transfer?: Transferable[]): void;
};

scope.onmessage = async ({ data }) => {
  try {
    const world = await openPack(data.bytes, data.manifest);
    const views = [
      world.terrain.heights,
      ...world.buildings.flatMap((b) => b.rings),
      ...world.ways.map((w) => w.points),
      ...world.areas.flatMap((a) => a.rings),
    ];
    // Many views share a few buffers; each buffer may be transferred only once.
    scope.postMessage({ ok: true, world }, [...new Set(views.map((v) => v.buffer as ArrayBuffer))]);
  } catch (error) {
    scope.postMessage({ ok: false, error: error instanceof Error ? error.message : String(error) });
  }
};
