import type { LandmarkTransfer } from "../render/landmarks/build.ts";
import type { CullCache } from "../render/landmarks/cullCache.ts";
import type { WorldData } from "../world/types.ts";
import { openPack } from "./openPack.ts";
import type { Manifest } from "./schema.ts";

export interface DecodeRequest {
  bytes: Uint8Array;
  manifest: Manifest;
  /**
   * PERF-506: also build the hand-made landmarks here, after the world has been sent. They take about a
   * second of one core and the game needs all of them before its first Play (collision, ground cuts), so
   * building them beside the main thread, not in it, is the largest single cut of the load.
   */
  landmarks?: {
    cullCache: CullCache | null;
    /** Only these landmarks of the list, by index (`from` up to `to`), when two workers share the work. */
    part?: { from: number; to: number };
    /** This worker only builds landmarks: the world is not sent back. */
    only?: boolean;
  };
}

export type DecodeResponse = { ok: true; world: WorldData } | { ok: false; error: string };

/** The second message of a worker asked for landmarks. */
export type LandmarkResponse = { landmarks: LandmarkTransfer } | { landmarksError: string };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<DecodeRequest>) => void) | null;
  postMessage(message: DecodeResponse | LandmarkResponse, transfer?: Transferable[]): void;
};

scope.onmessage = async ({ data }) => {
  let world: WorldData;
  try {
    world = await openPack(data.bytes, data.manifest);
    if (data.landmarks?.only) {
      // Nothing to send back yet.
    } else if (data.landmarks) {
      // Sent as a copy: this thread still needs the world to build the landmarks from.
      scope.postMessage({ ok: true, world });
    } else {
      const views = [
        world.terrain.heights,
        ...world.buildings.flatMap((b) => b.rings),
        ...world.ways.map((w) => w.points),
        ...world.areas.flatMap((a) => a.rings),
      ];
      // Many views share a few buffers; each buffer may be transferred only once.
      scope.postMessage({ ok: true, world }, [...new Set(views.map((v) => v.buffer as ArrayBuffer))]);
    }
  } catch (error) {
    scope.postMessage({ ok: false, error: error instanceof Error ? error.message : String(error) });
    return;
  }
  if (!data.landmarks) return;
  try {
    // Loaded now, not at the start: the decode itself should not wait for the landmark code to be read.
    const [{ buildLandmarkTransfer }, { useCullCache }] = await Promise.all([
      import("../render/landmarks/build.ts"), import("../render/landmarks/cullCache.ts"),
    ]);
    useCullCache(data.landmarks.cullCache);
    const transfer = buildLandmarkTransfer(world, data.landmarks.part);
    const { solids } = transfer;
    const moved = [
      ...Object.values(transfer.arrays), transfer.paved, transfer.pavedLengths,
      solids.base, solids.top, solids.flags, solids.ringCount, solids.ringLength, solids.points,
    ].map((array) => array.buffer as ArrayBuffer);
    scope.postMessage({ landmarks: transfer }, moved);
  } catch (error) {
    scope.postMessage({ landmarksError: error instanceof Error ? error.message : String(error) });
  }
};
