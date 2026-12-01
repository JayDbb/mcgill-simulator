/** CI gate: the committed pack must be valid and must match a fresh build. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { openPack } from "../../src/pack/openPack.ts";
import type { Manifest } from "../../src/pack/schema.ts";
import { buildPack } from "./build.ts";
import { PATHS } from "./paths.ts";

try {
  const manifest = JSON.parse(readFileSync(PATHS.manifest, "utf8")) as Manifest;
  const bytes = readFileSync(PATHS.pack);
  const sha = createHash("sha256").update(bytes).digest("hex");
  if (bytes.length !== manifest.pack.bytes || sha !== manifest.pack.sha256) {
    throw new Error("Compressed pack does not match the manifest");
  }
  await openPack(new Uint8Array(bytes), manifest);

  // Compare decoded content, not gzip output, which can differ between zlib versions.
  const fresh = buildPack().manifest;
  const content = (m: Manifest): string => JSON.stringify({ ...m, pack: m.pack.decodedSha256 });
  if (content(fresh) !== content(manifest)) {
    throw new Error("Pack is stale: inputs or pipeline changed. Run npm run data:build");
  }
  console.log(`Pack OK: ${manifest.counts.buildings} buildings, ${manifest.pack.bytes} bytes, reproducible.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
