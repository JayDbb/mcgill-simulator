/**
 * Downloads the campus window of the elevation source. Run only to refresh the
 * versioned input; the pack build is offline. Never reads data/checkpoints.json.
 */
import { writeFileSync } from "node:fs";
import { campusBounds, toLatLon } from "../../src/core/coords.ts";
import { PATHS } from "./paths.ts";
import { openSource, SOURCE_URL, sourceVersion } from "./terrain/cog.ts";
import { encodeExtract, windowHash } from "./terrain/extract.ts";
import { CELL_SIZE, gridShape } from "./terrain/grid.ts";
import { toSource } from "./terrain/projection.ts";

const bounds = campusBounds();
const { cols, rows } = gridShape(bounds);
let [minE, minN, maxE, maxN] = [Infinity, Infinity, -Infinity, -Infinity];
// The local grid is rotated relative to the source, so project its whole edge.
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    if (r !== 0 && r !== rows - 1 && c !== 0 && c !== cols - 1) continue;
    const { e, n } = toSource(toLatLon({ x: bounds.minX + c * CELL_SIZE, z: bounds.minZ + r * CELL_SIZE }));
    minE = Math.min(minE, e);
    maxE = Math.max(maxE, e);
    minN = Math.min(minN, n);
    maxN = Math.max(maxN, n);
  }
}

const version = await sourceVersion();
const read = await openSource();
const window = await read(minE, minN, maxE, maxN);
const bytes = encodeExtract(window);
writeFileSync(PATHS.rawTerrain, bytes);
writeFileSync(
  PATHS.rawTerrainInfo,
  `${JSON.stringify({ retrievedAt: new Date().toISOString(), url: SOURCE_URL, ...version, window: { cols: window.cols, rows: window.rows, left: window.left, top: window.top, resX: window.resX, resY: window.resY, noData: window.noData }, windowSha256: windowHash(window) }, null, 2)}\n`,
);
console.log(`Saved ${window.cols} x ${window.rows} pixels (${bytes.length} bytes compressed).`);
console.log("Set retrievedAt in docs/provenance/hrdem.json, then run npm run data:build.");
