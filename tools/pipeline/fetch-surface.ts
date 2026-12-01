/**
 * Downloads the surface model over exactly the pixels of the versioned terrain
 * extract, with range requests. Run only to refresh the input; the build is offline.
 */
import { writeFileSync } from "node:fs";
import { PATHS } from "./paths.ts";
import { openSource, SURFACE_URL, sourceVersion } from "./terrain/cog.ts";
import { readExtract } from "./terrain/extract.ts";
import { encodeSurface, surfaceHash, toCentimetres } from "./terrain/surfaceExtract.ts";

const STAC_COLLECTION = "https://datacube.services.geo.ca/stac/api/collections/hrdem-mosaic-1m";
const LICENSE = "OGL-Canada-2.0";
const collection = (await (await fetch(STAC_COLLECTION)).json()) as { license?: string };
if (collection.license !== LICENSE) throw new Error(`Expected license ${LICENSE}, the collection says ${collection.license}`);

const terrain = readExtract(PATHS.rawTerrain);
const version = await sourceVersion(SURFACE_URL);
const read = await openSource(SURFACE_URL);
const window = await read(
  terrain.left, terrain.top - terrain.rows * terrain.resY,
  terrain.left + terrain.cols * terrain.resX, terrain.top, 0,
);
const keys = ["cols", "rows", "left", "top", "resX", "resY"] as const;
if (keys.some((key) => window[key] !== terrain[key])) throw new Error("The surface and terrain grids do not match");

const centimetres = toCentimetres(window);
const bytes = encodeSurface(window, centimetres);
writeFileSync(PATHS.rawSurface, bytes);
writeFileSync(
  PATHS.rawSurfaceInfo,
  `${JSON.stringify({ retrievedAt: new Date().toISOString(), url: SURFACE_URL, stacItem: "9_2-mosaic-1m", collectionLicense: collection.license, ...version, window: Object.fromEntries(keys.map((key) => [key, window[key]])), centimetresSha256: surfaceHash(centimetres) }, null, 2)}\n`,
);
console.log(`Saved ${window.cols} x ${window.rows} pixels (${bytes.length} bytes compressed).`);
console.log("Set retrievedAt in docs/provenance/hrdem-dsm.json, then run npm run data:build.");
