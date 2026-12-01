/**
 * DATA-001.4: reads the campus window of candidate terrain rasters with HTTP range
 * requests and compares each with the committed HRDEM mosaic extract. Needs network.
 * Descriptive only: agreement between rasters is not accuracy, and most share surveys.
 * Usage: node tools/analysis/terrain-sources.ts <empty download dir>
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fromUrl } from "geotiff";
import proj4 from "proj4";
import { campusBounds, toLatLon } from "../../src/core/coords.ts";
import { PATHS } from "../pipeline/paths.ts";
import { readExtract } from "../pipeline/terrain/extract.ts";
import { toSource } from "../pipeline/terrain/projection.ts";
import { sampleWindow, type RasterWindow } from "../pipeline/terrain/raster.ts";
import { readSurface } from "../pipeline/terrain/surfaceExtract.ts";

const AGENT = { "User-Agent": "campus-sim-dev/0.1" };
const NRCAN = "https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-lidar";
const PROJECTS = [
  "VILLE_MONTREAL-VILLE_MONTREAL-1m",
  "QC-Fleuve_St_Laurent_2018-1m",
  "QC-DIF_Grand_Montreal_2018-1m",
  "QC-600023_52_CMM_2023-1m",
];
const MERN = "https://diffusion.mern.gouv.qc.ca/diffusion/RGQ/Imagerie/MNT";
const CRS: Record<number, string> = {
  3979: "+proj=lcc +lat_0=49 +lon_0=-95 +lat_1=49 +lat_2=77 +x_0=0 +y_0=0 +ellps=GRS80 +units=m +no_defs",
  6622: "+proj=lcc +lat_0=44 +lon_0=-68.5 +lat_1=60 +lat_2=46 +x_0=0 +y_0=0 +ellps=GRS80 +units=m +no_defs",
  2950: "+proj=tmerc +lat_0=0 +lon_0=-73.5 +k=0.9999 +x_0=304800 +y_0=0 +ellps=GRS80 +units=m +no_defs",
};
const QUEBEC = [
  `${MERN}/2023_Cmm_Mnt_1m/Ccl/Geotiff/MNT2023-2024_7368_4548_CCL_1M.tif`,
  `${MERN}/2018_Fleuvesaintlaurent_Mnt_1m/Ccl/Geotiff/MNT2018_7368_4548_CCL_1M.tif`,
  "https://diffusion.mffp.gouv.qc.ca/Diffusion/DonneeGratuite/Foret/IMAGERIE/Produits_derives_LiDAR/31H/31H12SE/MNT_31H12SE.tif",
];

/** The MERN files give no EPSG code; accept them as 6622 only if every Lambert parameter matches. */
function projectedCode(keys: Record<string, unknown>): number {
  if (keys.ProjectedCSTypeGeoKey !== 32767) return Number(keys.ProjectedCSTypeGeoKey ?? 0);
  const lambert6622: Record<string, number> = {
    ProjCoordTransGeoKey: 8, ProjStdParallel1GeoKey: 60, ProjStdParallel2GeoKey: 46,
    ProjFalseOriginLongGeoKey: -68.5, ProjFalseOriginLatGeoKey: 44, ProjFalseOriginEastingGeoKey: 0, ProjFalseOriginNorthingGeoKey: 0,
  };
  // NAD83(CSRS) is given as the datum (6140) in some files and as the geographic system (4140) in others.
  const csrs = keys.GeogGeodeticDatumGeoKey === 6140 || keys.GeographicTypeGeoKey === 4140;
  return csrs && Object.entries(lambert6622).every(([k, v]) => keys[k] === v) ? 6622 : 32767;
}

const out = process.argv[2];
if (!out) throw new Error("Give an empty download directory");
mkdirSync(out, { recursive: true });

/** Points every 4 m over the campus bounds, as latitude and longitude. */
const bounds = campusBounds();
const points: { lat: number; lon: number }[] = [];
for (let z = bounds.minZ; z <= bounds.maxZ; z += 4) {
  for (let x = bounds.minX; x <= bounds.maxX; x += 4) points.push(toLatLon({ x, z }));
}

async function readCampus(url: string) {
  const head = await fetch(url, { method: "HEAD", headers: AGENT });
  if (!head.ok) throw new Error(`HEAD ${head.status}`);
  const tiff = await fromUrl(url, { headers: AGENT });
  const image = await tiff.getImage(0);
  const keys = image.getGeoKeys() as { ProjectedCSTypeGeoKey?: number; GTRasterTypeGeoKey?: number };
  const epsg = projectedCode(image.getGeoKeys() as Record<string, unknown>);
  const def = CRS[epsg];
  const described = {
    url,
    bytes: Number(head.headers.get("content-length")),
    lastModified: head.headers.get("last-modified"),
    etag: head.headers.get("etag"),
    epsg,
    pixel: image.getResolution().slice(0, 2),
    tile: [image.getTileWidth(), image.getTileHeight()],
  };
  console.log(JSON.stringify(described));
  if (!def) throw new Error(`No projection definition for EPSG:${epsg}`);
  const project = proj4("+proj=longlat +ellps=GRS80 +no_defs", def);
  const projected = points.map((p) => project.forward([p.lon, p.lat]) as [number, number]);
  const [originX, originY] = image.getOrigin() as [number, number];
  const [stepX, stepY] = image.getResolution() as [number, number];
  const resX = Math.abs(stepX);
  const resY = Math.abs(stepY);
  const shift = keys.GTRasterTypeGeoKey === 2 ? 0.5 : 0;
  const left = originX - shift * resX;
  const top = originY + shift * resY;
  const es = projected.map((p) => p[0]);
  const ns = projected.map((p) => p[1]);
  const min = (v: number[]) => v.reduce((a, b) => Math.min(a, b), Infinity);
  const max = (v: number[]) => v.reduce((a, b) => Math.max(a, b), -Infinity);
  const c0 = Math.max(0, Math.floor((min(es) - left) / resX) - 4);
  const c1 = Math.min(image.getWidth(), Math.ceil((max(es) - left) / resX) + 4);
  const r0 = Math.max(0, Math.floor((top - max(ns)) / resY) - 4);
  const r1 = Math.min(image.getHeight(), Math.ceil((top - min(ns)) / resY) + 4);
  if (c1 <= c0 || r1 <= r0) throw new Error("Campus is outside this raster");
  const [band] = (await image.readRasters({ window: [c0, r0, c1, r1] })) as unknown as [ArrayLike<number>];
  const window: RasterWindow = {
    left: left + c0 * resX, top: top - r0 * resY, resX, resY,
    cols: c1 - c0, rows: r1 - r0, noData: image.getGDALNoData(), data: Float32Array.from(band),
  };
  const bytes = Buffer.from(window.data.buffer);
  writeFileSync(join(out!, `${url.slice(url.lastIndexOf("/") + 1)}.window.f32`), bytes);
  const values = projected.map(([e, n]) => sampleWindow(window, e, n));
  return { described: { ...described, windowSha256: createHash("sha256").update(bytes).digest("hex") }, values };
}

function compare(values: (number | null)[], reference: (number | null)[]) {
  const diff: number[] = [];
  let missing = 0;
  values.forEach((v, i) => {
    if (v === null) missing++;
    else if (reference[i] !== null) diff.push(v - reference[i]!);
  });
  if (!diff.length) return { compared: 0, missingShare: missing / values.length };
  diff.sort((a, b) => a - b);
  const q = (list: number[], p: number): number => list[Math.round((list.length - 1) * p)]!;
  const median = q(diff, 0.5);
  const spread = diff.map((d) => Math.abs(d - median)).sort((a, b) => a - b);
  return {
    compared: diff.length,
    missingShare: missing / values.length,
    medianDifference: median,
    medianAbsFromMedian: q(spread, 0.5),
    p95AbsFromMedian: q(spread, 0.95),
    maxAbsFromMedian: spread.at(-1)!,
    identicalShare: diff.filter((d) => Math.abs(d) < 0.005).length / diff.length,
  };
}

const dtm = readExtract(PATHS.rawTerrain);
const dsm = readSurface(PATHS.rawSurface).window;
const onMosaic = (raster: RasterWindow) =>
  points.map((p) => {
    const { e, n } = toSource(p);
    return sampleWindow(raster, e, n);
  });
const mosaic = { dtm: onMosaic(dtm), dsm: onMosaic(dsm) };

const results: unknown[] = [];
const wanted = [
  ...PROJECTS.flatMap((name) => (["dtm", "dsm"] as const).map((kind) => ({ url: `${NRCAN}/${name}-${kind}.tif`, kind }))),
  ...QUEBEC.map((url) => ({ url, kind: "dtm" as const })),
];
for (const { url, kind } of wanted) {
  for (let attempt = 1; ; attempt++) {
    try {
      const { described, values } = await readCampus(url);
      results.push({ ...described, comparedWith: `mosaic ${kind}`, ...compare(values, mosaic[kind]) });
      break;
    } catch (error) {
      if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, 5000 * attempt));
      else {
        results.push({ url, error: String(error) });
        break;
      }
    }
  }
  console.log(JSON.stringify(results.at(-1)));
}
writeFileSync(join(out, "terrain-sources.json"), `${JSON.stringify({ retrievedAt: new Date().toISOString(), points: points.length, results }, null, 2)}\n`);
