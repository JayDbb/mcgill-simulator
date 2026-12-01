/**
 * CI gate: the committed packs must be valid, and the packs and reports must match a fresh
 * build. Optional arguments name other pack and report directories, to check a copy.
 */
import { buildOutputs, checkOutputs } from "./outputs.ts";
import { PATHS } from "./paths.ts";

const [packDir = PATHS.packDir, reportDir = PATHS.reportDir] = process.argv.slice(2);

try {
  const fresh = buildOutputs();
  const errors = await checkOutputs(packDir, reportDir, fresh);
  if (errors.length) throw new Error(errors.join("\n"));
  const { counts, pack, outerTerrain } = fresh.manifest;
  console.log(`Packs OK: ${counts.buildings} buildings, world ${pack.bytes} bytes, outer terrain ${outerTerrain.pack.bytes} bytes, reproducible.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
