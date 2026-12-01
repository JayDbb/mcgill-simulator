/** Every file the build writes, and the check that the committed copies are valid and current. */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { openOuter, validateOuter } from "../../src/pack/outerPack.ts";
import { openPack } from "../../src/pack/openPack.ts";
import type { Manifest, PackFile } from "../../src/pack/schema.ts";
import { REQUIRED_BUILDINGS, validateWorld } from "../../src/pack/validate.ts";
import { barrierReport } from "./barrierReport.ts";
import { buildPack } from "./build.ts";
import { geometryReport } from "./geometryReport.ts";
import { heightsReport } from "./heightsReport.ts";
import { qualityReport } from "./qualityReport.ts";

export const MANIFEST = "manifest.json";
/** Compressed sizes depend on the zlib version, so this part of the quality report is not compared. */
const MACHINE_SECTION = "\n## Measured sizes in bytes";

export function buildOutputs() {
  const build = buildPack();
  const { world, report, manifest, heights, outer } = build;
  const errors = [...validateWorld(world, manifest), ...validateOuter(outer.terrain, manifest)];
  if (errors.length) throw new Error(`The build produced an invalid pack:\n${errors.join("\n")}`);
  return {
    manifest,
    /** Keyed by file name in the pack directory. */
    packs: { [manifest.pack.file]: build.compressed, [manifest.outerTerrain.pack.file]: outer.compressed },
    /** Keyed by file name in the report directory. */
    reports: {
      "osm-quality.md": qualityReport(build),
      "barriers.md": barrierReport(build.barrierReport),
      "building-heights.md": heightsReport(heights),
      "geometry-review.md": geometryReport({
        world, outer: outer.terrain, report, estimates: heights.estimates, tags: heights.tags, required: REQUIRED_BUILDINGS,
      }),
    },
  };
}

export type Outputs = ReturnType<typeof buildOutputs>;

const comparable = (report: string): string => report.split(MACHINE_SECTION)[0]!;
const message = (error: unknown): string => (error instanceof Error ? error.message || error.name : String(error));

/** Gzip output can differ between zlib versions, so packs are compared by decoded content. */
const content = (manifest: Manifest): string => {
  const strip = ({ file, decodedBytes, decodedSha256 }: PackFile) => ({ file, decodedBytes, decodedSha256 });
  return JSON.stringify({
    ...manifest,
    pack: strip(manifest.pack),
    outerTerrain: { ...manifest.outerTerrain, pack: strip(manifest.outerTerrain.pack) },
  });
};

/** Problems with the committed packs and reports, against a fresh build. Empty when all is well. */
export async function checkOutputs(packDir: string, reportDir: string, fresh: Outputs): Promise<string[]> {
  const errors: string[] = [];
  let manifest: Manifest;
  try {
    manifest = JSON.parse(readFileSync(join(packDir, MANIFEST), "utf8")) as Manifest;
    const expected = [MANIFEST, manifest.pack.file, manifest.outerTerrain.pack.file];
    for (const file of readdirSync(packDir)) {
      if (!expected.includes(file)) errors.push(`${file}: not listed in the manifest`);
    }
  } catch (error) {
    return [`The manifest cannot be read: ${message(error)}`];
  }

  const packs = [
    [manifest.pack, openPack],
    [manifest.outerTerrain.pack, openOuter],
  ] as const;
  for (const [entry, open] of packs) {
    try {
      const bytes = readFileSync(join(packDir, entry.file));
      if (bytes.length !== entry.bytes || createHash("sha256").update(bytes).digest("hex") !== entry.sha256) {
        errors.push(`${entry.file}: compressed pack does not match the manifest`);
      }
      await open(new Uint8Array(bytes), manifest);
    } catch (error) {
      errors.push(`${entry.file}: ${message(error)}`);
    }
  }

  if (content(fresh.manifest) !== content(manifest)) {
    errors.push("Packs are stale: inputs or pipeline changed. Run npm run data:build");
  }
  for (const [file, text] of Object.entries(fresh.reports)) {
    const path = join(reportDir, file);
    if (!existsSync(path) || comparable(readFileSync(path, "utf8")) !== comparable(text)) {
      errors.push(`${file}: report is missing or stale. Run npm run data:build`);
    }
  }
  return errors;
}
