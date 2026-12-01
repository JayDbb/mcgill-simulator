/**
 * DATA-001.4: compares the vertices of the city's 2015 terrain TIN (LandXML) inside the
 * campus box with the committed HRDEM extract. Descriptive only. Offline once downloaded.
 * Usage: node tools/analysis/mtl-tin.ts <MNT2015_arrondissement_Ville-Marie.xml>
 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import proj4 from "proj4";
import { CAMPUS_BBOX } from "../../src/core/coords.ts";
import { PATHS } from "../pipeline/paths.ts";
import { readExtract } from "../pipeline/terrain/extract.ts";
import { toSource } from "../pipeline/terrain/projection.ts";
import { sampleWindow } from "../pipeline/terrain/raster.ts";

const MTM8 = "+proj=tmerc +lat_0=0 +lon_0=-73.5 +k=0.9999 +x_0=304800 +y_0=0 +ellps=GRS80 +units=m +no_defs";
const inverse = proj4(MTM8, "+proj=longlat +ellps=GRS80 +no_defs");
const { south, west, north, east } = CAMPUS_BBOX;
const dtm = readExtract(PATHS.rawTerrain);

let total = 0;
const differences: number[] = [];
const point = /<P id="\d+">\s*([\d.-]+) ([\d.-]+) ([\d.-]+)<\/P>/;
for await (const line of createInterface({ input: createReadStream(process.argv[2]!), crlfDelay: Infinity })) {
  const match = point.exec(line);
  if (!match) continue;
  total++;
  const [northing, easting, z] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const [lon, lat] = inverse.forward([easting, northing]) as [number, number];
  if (lat < south || lat > north || lon < west || lon > east) continue;
  const { e, n } = toSource({ lat, lon });
  const model = sampleWindow(dtm, e, n);
  if (model !== null) differences.push(z - model);
}
differences.sort((a, b) => a - b);
const q = (list: number[], p: number): number => list[Math.round((list.length - 1) * p)]!;
const median = q(differences, 0.5);
const spread = differences.map((d) => Math.abs(d - median)).sort((a, b) => a - b);
console.log(JSON.stringify({
  verticesInFile: total, verticesInCampusBox: differences.length, medianDifference: median,
  medianAbsFromMedian: q(spread, 0.5), p95AbsFromMedian: q(spread, 0.95), maxAbsFromMedian: spread.at(-1),
}));
