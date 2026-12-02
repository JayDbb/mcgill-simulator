/** Prints the triangle count of every landmark. Usage: node tools/landmark-triangles.ts */
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import { loadRealWorld } from "../tests/helpers.ts";

const built = buildLandmarks(await loadRealWorld());
let total = 0;
for (const r of built.ranges) {
  console.log(r.name.padEnd(28), String(r.count / 3).padStart(8));
  total += r.count / 3;
}
console.log("total".padEnd(28), String(total).padStart(8));
