/** Prints building footprints in the landmark frame (axis 0.8192, 0.5736). Usage: node tools/dump-footprints.ts way/1 way/2 */
import { loadRealWorld } from "../tests/helpers.ts";
import { sampleTerrain } from "../src/world/terrain.ts";

const world = await loadRealWorld();
const [ax0, ax1] = (process.env.AX ?? "0.8192,0.5736").split(",").map(Number) as [number, number];
const len = Math.hypot(ax0, ax1);
const AX = [ax0 / len, ax1 / len] as const;
const r1 = (v: number): number => Math.round(v * 10) / 10;
for (const id of process.argv.slice(2)) {
  const b = world.buildings.find((x) => x.id === id);
  if (!b) {
    console.log(id, "missing");
    continue;
  }
  const r = b.rings[0]!;
  const pts = Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2]!, r[i * 2 + 1]!] as const);
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cz = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  console.log(id, "h", b.height, b.heightSource, "centre", cx.toFixed(1), cz.toFixed(1), "ground", sampleTerrain(world.terrain, cx, cz).toFixed(1), "rings", b.rings.length);
  console.log(" world", JSON.stringify(pts.map(([x, z]) => [r1(x), r1(z)])));
  console.log(" frame", JSON.stringify(pts.map(([x, z]) => [r1(x * AX[0] + z * AX[1]), r1(-x * AX[1] + z * AX[0])])));
}
