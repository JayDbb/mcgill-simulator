/**
 * The DATA-002.2 height check. It needs an approved data/checkpoints.json, which does not exist yet.
 * Needs network for the checkpoints outside the pack. Appends every run to the report.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { toLocal } from "../../src/core/coords.ts";
import { openPack } from "../../src/pack/openPack.ts";
import type { Manifest } from "../../src/pack/schema.ts";
import { sampleTerrain } from "../../src/world/terrain.ts";
import { PATHS } from "./paths.ts";
import { openSource, sourceVersion } from "./terrain/cog.ts";
import { windowHash } from "./terrain/extract.ts";
import { toSource } from "./terrain/projection.ts";
import { sampleWindow } from "./terrain/raster.ts";
import { judge } from "./terrain/judge.ts";

interface Plan {
  status: string;
  toleranceMetres: number;
  medianToleranceMetres: number;
  points: { id: string; lat: number; lon: number; groundHeightCgvd2013: number; insidePack: boolean }[];
}

const plan = JSON.parse(readFileSync(PATHS.checkpoints, "utf8")) as Plan;
// The status is only a safeguard against accidents; approval itself is the recorded review.
if (!plan.status.startsWith("approved")) throw new Error("data/checkpoints.json is not approved; do not measure");
if (plan.points.length !== 5 || new Set(plan.points.map((p) => p.id)).size !== 5) throw new Error("Exactly five unique points are required");
if (![plan.toleranceMetres, plan.medianToleranceMetres].every((v) => Number.isFinite(v) && v > 0)) throw new Error("Both limits must be positive numbers");
const git = (...args: string[]): string => execFileSync("git", args, { encoding: "utf8" }).trim();
if (git("status", "--porcelain", "--", "tools", "src", "data/checkpoints.json", "data/raw", "data/overrides.json", "docs/provenance", "public/data/pack", "package.json", "package-lock.json")) {
  throw new Error("Commit the pipeline, inputs, pack and checkpoints before measuring, so the run can be reproduced");
}

const manifest = JSON.parse(readFileSync(PATHS.manifest, "utf8")) as Manifest;
const world = await openPack(new Uint8Array(readFileSync(PATHS.pack)), manifest);
const originElevation = world.terrain.originElevation;
if (originElevation === undefined) throw new Error("The pack has no real terrain");

const version = await sourceVersion();
const extracted = JSON.parse(readFileSync(PATHS.rawTerrainInfo, "utf8")) as { etag: string };
if (version.etag !== extracted.etag) throw new Error("The live elevation source differs from the extract the pack was built from");
const read = await openSource();
const results: { id: string; expected: number; sampled: number | null; where: string }[] = [];
for (const point of plan.points) {
  const local = toLocal(point);
  const { minX, minZ, maxX, maxZ } = world.bounds;
  const inside = local.x >= minX && local.x <= maxX && local.z >= minZ && local.z <= maxZ;
  if (inside !== point.insidePack) throw new Error(`${point.id}: insidePack is wrong`);
  let sampled: number | null;
  let where: string;
  if (inside) {
    sampled = sampleTerrain(world.terrain, local.x, local.z) + originElevation;
    where = "pack";
  } else {
    const { e, n } = toSource(point);
    const window = await read(e, n, e, n);
    sampled = sampleWindow(window, e, n);
    where = `source, window sha256 ${windowHash(window).slice(0, 16)}`;
  }
  results.push({ id: point.id, expected: point.groundHeightCgvd2013, sampled, where });
}

const verdict = judge(
  results.map((r) => (r.sampled === null ? null : r.sampled - r.expected)),
  plan.toleranceMetres,
  plan.medianToleranceMetres,
);
const section = `
## Run ${new Date().toISOString()}

- Commit: ${git("rev-parse", "HEAD")}
- Pack decoded sha256: ${manifest.pack.decodedSha256}
- Source: ETag ${version.etag}, Last-Modified ${version.lastModified}, ${version.bytes} bytes
- Origin elevation: ${originElevation} m
- Limits: each |error| <= ${plan.toleranceMetres} m, |median| <= ${plan.medianToleranceMetres} m

| Point | Ground (m) | Sampled (m) | Signed error (m) | Within limit | Sampled from |
|---|---:|---:|---:|---|---|
${results.map((r, i) => `| ${r.id} | ${r.expected} | ${r.sampled ?? "no data"} | ${verdict.errors[i] ?? "n/a"} | ${verdict.within[i] ? "yes" : "NO"} | ${r.where} |`).join("\n")}

- Median signed error: ${verdict.median ?? "n/a"} m
- **Result: ${verdict.pass ? "PASS" : "FAIL"}**
`;
if (!existsSync(PATHS.heightReport)) {
  writeFileSync(PATHS.heightReport, "# Height checks\n\nEvery run is appended and none is removed. Method: data/checkpoints.json.\n");
}
appendFileSync(PATHS.heightReport, section);
console.log(section);
process.exit(verdict.pass ? 0 : 1);
