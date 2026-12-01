/**
 * Downloads the elevation model around the campus for the coarse outer terrain, with
 * range requests, and stores block means. Run only to refresh the input; the build is offline.
 */
import { writeFileSync } from "node:fs";
import { campusBounds, toLatLon } from "../../src/core/coords.ts";
import { PATHS } from "./paths.ts";
import { openSource, SOURCE_URL, sourceVersion } from "./terrain/cog.ts";
import { gridShape } from "./terrain/grid.ts";
import { blockMean, OUTER_BLOCK, OUTER_CELL_SIZE, outerBounds } from "./terrain/outer.ts";
import { toSource } from "./terrain/projection.ts";
import { encodeSurface, surfaceHash, toCentimetres } from "./terrain/surfaceExtract.ts";

const STAC_COLLECTION = "https://datacube.services.geo.ca/stac/api/collections/hrdem-mosaic-1m";
const LICENSE = "OGL-Canada-2.0";
const collection = (await (await fetch(STAC_COLLECTION)).json()) as { license?: string };
if (collection.license !== LICENSE) throw new Error(`Expected license ${LICENSE}, the collection says ${collection.license}`);

const area = outerBounds(campusBounds());
const { cols, rows } = gridShape(area, OUTER_CELL_SIZE);
let [minE, minN, maxE, maxN] = [Infinity, Infinity, -Infinity, -Infinity];
// The local grid is rotated relative to the source, so project its whole edge.
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    if (r !== 0 && r !== rows - 1 && c !== 0 && c !== cols - 1) continue;
    const { e, n } = toSource(toLatLon({ x: area.minX + c * OUTER_CELL_SIZE, z: area.minZ + r * OUTER_CELL_SIZE }));
    minE = Math.min(minE, e);
    maxE = Math.max(maxE, e);
    minN = Math.min(minN, n);
    maxN = Math.max(maxN, n);
  }
}

const version = await sourceVersion(SOURCE_URL);
const read = await openSource(SOURCE_URL);
// Two spare blocks on every side for bilinear sampling. The width and height must be whole blocks.
const spare = 2 * OUTER_BLOCK;
const width = Math.ceil((maxE - minE + 2 * spare) / OUTER_BLOCK) * OUTER_BLOCK;
const height = Math.ceil((maxN - minN + 2 * spare) / OUTER_BLOCK) * OUTER_BLOCK;
const left = Math.floor(minE - spare);
const top = Math.ceil(maxN + spare);
const full = await read(left, top - height, left + width, top, 0);
const window = blockMean(full, OUTER_BLOCK);
const centimetres = toCentimetres(window);
const missing = window.data.reduce((n, v) => n + (Number.isFinite(v) ? 0 : 1), 0);
const bytes = encodeSurface(window, centimetres);
writeFileSync(PATHS.rawOuter, bytes);
const keys = ["cols", "rows", "left", "top", "resX", "resY"] as const;
writeFileSync(
  PATHS.rawOuterInfo,
  `${JSON.stringify({ retrievedAt: new Date().toISOString(), url: SOURCE_URL, stacItem: "9_2-mosaic-1m", collectionLicense: collection.license, ...version, sourcePixelsPerCell: OUTER_BLOCK, window: Object.fromEntries(keys.map((key) => [key, window[key]])), centimetresSha256: surfaceHash(centimetres) }, null, 2)}\n`,
);
console.log(`Saved ${window.cols} x ${window.rows} cells of ${window.resX} m, ${missing} missing (${bytes.length} bytes compressed).`);
console.log("Set retrievedAt in docs/provenance/hrdem-outer.json, then run npm run data:build.");
