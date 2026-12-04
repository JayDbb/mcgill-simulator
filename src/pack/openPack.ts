/** Verifies and decodes downloaded pack bytes. Used by the worker and by tests. */
import type { WorldData } from "../world/types.ts";
import type { Manifest, PackFile } from "./schema.ts";
import { gunzipSync } from "./inflate.ts";
import { sha256, validateWorld } from "./validate.ts";
import { decodeWorld } from "./worldPack.ts";

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  // Safari before 16.4 (iPhones on iOS 15 to 16.3) has no DecompressionStream.
  if (typeof DecompressionStream === "undefined") return gunzipSync(bytes);
  const stream = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Inflates if needed and checks the content against its manifest entry. */
export async function openBytes(bytes: Uint8Array, expected: PackFile): Promise<Uint8Array> {
  // Some servers send .gz files with Content-Encoding, so the browser has already inflated them.
  const damaged = (error: unknown): never => {
    // A browser reports a bad gzip stream only as "Failed to fetch".
    const why = error instanceof Error ? error.message : String(error);
    throw new Error(`${expected.file} is damaged and could not be decompressed (${why}). Reload to download it again.`);
  };
  const decoded = bytes[0] === 0x1f && bytes[1] === 0x8b ? await gunzip(bytes).catch(damaged) : bytes;
  if (decoded.length !== expected.decodedBytes || (await sha256(decoded)) !== expected.decodedSha256) {
    throw new Error("World pack does not match its manifest. Rebuild with: npm run data:build");
  }
  return decoded;
}

export async function openPack(bytes: Uint8Array, manifest: Manifest): Promise<WorldData> {
  const world = decodeWorld(await openBytes(bytes, manifest.pack));
  const errors = validateWorld(world, manifest);
  if (errors.length) throw new Error(`Invalid world pack: ${errors.slice(0, 5).join("; ")}`);
  return world;
}
