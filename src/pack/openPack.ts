/** Verifies and decodes downloaded pack bytes. Used by the worker and by tests. */
import type { WorldData } from "../world/types.ts";
import type { Manifest } from "./schema.ts";
import { sha256, validateWorld } from "./validate.ts";
import { decodeWorld } from "./worldPack.ts";

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function openPack(bytes: Uint8Array, manifest: Manifest): Promise<WorldData> {
  // Some servers send .gz files with Content-Encoding, so the browser has already inflated them.
  const decoded = bytes[0] === 0x1f && bytes[1] === 0x8b ? await gunzip(bytes) : bytes;
  if (decoded.length !== manifest.pack.decodedBytes || (await sha256(decoded)) !== manifest.pack.decodedSha256) {
    throw new Error("World pack does not match its manifest. Rebuild with: npm run data:build");
  }
  const world = decodeWorld(decoded);
  const errors = validateWorld(world, manifest);
  if (errors.length) throw new Error(`Invalid world pack: ${errors.slice(0, 5).join("; ")}`);
  return world;
}
