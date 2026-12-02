/**
 * DATA-002.2 height check against surveyed marks (npm run data:check-checkpoints).
 * Reads docs/provenance/height-checkpoints.json and samples the committed packs. Refuses to run
 * unless a reviewer approved the checkpoints and tolerances (status starts with "approved") and
 * approvedHash matches the current points and limits, because AGENT.md requires them to be fixed
 * before measuring. The reference heights are used to verify the terrain only and are never an
 * input of the terrain model. Prints a report; it does not write files.
 */
import { readFileSync } from "node:fs";
import { openOuter } from "../src/pack/outerPack.ts";
import { openPack } from "../src/pack/openPack.ts";
import type { Manifest } from "../src/pack/schema.ts";
import { approvalProblems, evaluatePoint, judgePlan, sampleDisc, validatePlan, type Plan } from "./checkpoints.ts";
import { PATHS } from "./pipeline/paths.ts";

const planPath = new URL("../docs/provenance/height-checkpoints.json", import.meta.url);
const plan = JSON.parse(readFileSync(planPath, "utf8")) as Plan;
const blocked = approvalProblems(plan);
if (blocked.length) {
  throw new Error(`height-checkpoints.json is not approved; do not measure (AGENT.md: Measure honestly): ${blocked.join("; ")}`);
}
const problems = validatePlan(plan);
if (problems.length) throw new Error(`Invalid checkpoint plan: ${problems.join("; ")}`);

const manifest = JSON.parse(readFileSync(PATHS.manifest, "utf8")) as Manifest;
const world = await openPack(new Uint8Array(readFileSync(PATHS.pack)), manifest);
const outer = await openOuter(new Uint8Array(readFileSync(`${PATHS.packDir}/${manifest.outerTerrain.pack.file}`)), manifest);
const grids = { inner: world.terrain, outer };

const results = plan.points.map((p) => evaluatePoint(p, sampleDisc(grids[p.grid], p.position, p.radiusMetres), plan.toleranceFactor));
const verdict = judgePlan(results, plan.medianToleranceMetres);
const f = (v: number): string => v.toFixed(2);
console.log(`Pack decoded sha256: ${manifest.pack.decodedSha256}`);
console.log("| Point | Expected ground (m) | Min / median / max error (m) | Closest, info only (m) | Tolerance on median (m) | Pass |");
console.log("|---|---:|---|---:|---:|---|");
for (const r of results) {
  console.log(`| ${r.id} (${r.grid}) | ${f(r.expected)} | ${f(r.min)} / ${f(r.median)} / ${f(r.max)} | ${f(r.closest)} | ${r.tolerance.toFixed(1)} | ${r.pass ? "yes" : "NO"} |`);
}
console.log(`Median of the point medians: ${f(verdict.medianOfMedians)} m (limit ${plan.medianToleranceMetres} m): ${verdict.medianPass ? "pass" : "FAIL"}`);
console.log(`Fine-grid (inner 4 m) median error, no limit: ${verdict.fineGridMedian === null ? "n/a" : `${f(verdict.fineGridMedian)} m`}`);
console.log(`Result: ${verdict.pass ? "PASS" : "FAIL"}`);
process.exit(verdict.pass ? 0 : 1);
