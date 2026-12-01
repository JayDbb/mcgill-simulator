/**
 * DATA-001.1 and .2: reads Montreal LOD2 CityGML as data only. Nothing is modelled,
 * rendered or added to the pack. GML files are downloaded separately and not committed.
 * Usage: node tools/analysis/lod2-inspect.ts <label> <tile.gml> [...]
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { gunzipSync } from "node:zlib";
import proj4 from "proj4";
import { pointInRings } from "../../src/core/geometry2d.ts";
import { stitchRings, type OsmElement } from "../pipeline/normalize.ts";
import { PATHS } from "../pipeline/paths.ts";
import { toSource } from "../pipeline/terrain/projection.ts";
import { sampleWindow } from "../pipeline/terrain/raster.ts";
import { readSurface } from "../pipeline/terrain/surfaceExtract.ts";

const MTM8 = "+proj=tmerc +lat_0=0 +lon_0=-73.5 +k=0.9999 +x_0=304800 +y_0=0 +ellps=GRS80 +units=m +no_defs";
const mtm = proj4("+proj=longlat +ellps=GRS80 +no_defs", MTM8);

const readOsm = (path: string): OsmElement[] =>
  (JSON.parse(gunzipSync(readFileSync(path)).toString("utf8")) as { elements: OsmElement[] }).elements;
const grounds = readOsm("data/raw/osm-barriers.json.gz").find((e) => e.type === "way" && e.id === 19912449)!;
const flatten = (points: { lat: number; lon: number }[]): number[] =>
  points.flatMap((p) => mtm.forward([p.lon, p.lat]) as [number, number]);
const groundsRing = flatten(grounds.geometry!);

/** Landmarks sampled for quality, and buildings the first inspection could not place. */
const LANDMARKS = ["Arts Building", "Leacock Building", "Redpath Museum"];
const EXTRA = /Strathcona Music|McIntyre Medical|Stewart Biology|Roddick Gates|Molson Stadium/;

const targets = readOsm(PATHS.rawOsm).flatMap((e) => {
  if (!e.tags?.building) return [];
  const raw = e.type === "way"
    ? [e.geometry ?? []]
    : stitchRings((e.members ?? []).filter((m) => m.type === "way").map((m) => m.geometry ?? [])) ?? [];
  const rings = raw.filter((r) => r.length > 3).map(flatten);
  if (!rings.length) return [];
  const first = rings[0]!;
  const cx = first.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0) / (first.length / 2);
  const cy = first.filter((_, i) => i % 2 === 1).reduce((a, b) => a + b, 0) / (first.length / 2);
  const name = e.tags.name ?? "";
  if (!pointInRings(cx, cy, [groundsRing]) && !EXTRA.test(name)) return [];
  return [{ id: `${e.type}/${e.id}`, name, rings }];
});

type Kind = "RoofSurface" | "WallSurface" | "GroundSurface";
interface Polygon { kind: Kind; rings: number[][] }
interface CityObject { id: string; tile: string; bytes: number; polygons: Polygon[]; plan: { xy: number[]; box: number[] }[] }

const bounds2d = (xy: number[]): number[] => {
  const x = xy.filter((_, i) => i % 2 === 0);
  const y = xy.filter((_, i) => i % 2 === 1);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
};
const planOf = (ring: number[]): number[] => ring.filter((_, i) => i % 3 !== 2);

const [label, ...files] = process.argv.slice(2);
const objects: CityObject[] = [];
const tiles: string[] = [];
for (const path of files) {
  const text = readFileSync(path, "utf8");
  const tile = basename(path, ".gml");
  const blocks = text.split(/<(?:core:)?cityObjectMember>/).slice(1);
  let count = 0;
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const block of blocks) {
    const id = /<bldg:Building gml:id="([^"]+)"/.exec(block)?.[1];
    if (!id) continue;
    count++;
    const polygons: Polygon[] = [];
    for (const surface of block.matchAll(/<bldg:(RoofSurface|WallSurface|GroundSurface)[ >][\s\S]*?<\/bldg:\1>/g)) {
      for (const polygon of surface[0].matchAll(/<gml:Polygon[ >][\s\S]*?<\/gml:Polygon>/g)) {
        const rings = [...polygon[0].matchAll(/<gml:posList[^>]*>([^<]+)<\/gml:posList>/g)].map((m) => m[1]!.trim().split(/\s+/).map(Number));
        if (rings.length && rings.every((r) => r.length % 3 === 0 && r.every(Number.isFinite))) polygons.push({ kind: surface[1] as Kind, rings });
      }
    }
    const plan = polygons.filter((p) => p.kind === "GroundSurface").map((p) => {
      const xy = planOf(p.rings[0]!);
      return { xy, box: bounds2d(xy) };
    });
    for (const g of plan) {
      box[0] = Math.min(box[0]!, g.box[0]!);
      box[1] = Math.min(box[1]!, g.box[1]!);
      box[2] = Math.max(box[2]!, g.box[2]!);
      box[3] = Math.max(box[3]!, g.box[3]!);
    }
    objects.push({ id, tile, bytes: block.length, polygons, plan });
  }
  tiles.push(`| ${tile} | ${count} | ${box.map((v) => v.toFixed(0)).join(", ")} | ${/srsName="([^"]*)"/.exec(text)?.[1] ?? "not named"} |`);
}

// Coverage: share of a 1 m grid inside each OSM outline that falls inside any ground polygon.
const coverage = targets.map((target) => {
  const [x0, y0, x1, y1] = bounds2d(target.rings.flat());
  const near = objects.filter((o) => o.plan.some((g) => g.box[2]! >= x0! && g.box[0]! <= x1! && g.box[3]! >= y0! && g.box[1]! <= y1!));
  let inside = 0;
  let covered = 0;
  const per = new Map<CityObject, number>();
  for (let y = Math.floor(y0!) + 0.5; y < y1!; y++) {
    for (let x = Math.floor(x0!) + 0.5; x < x1!; x++) {
      if (!pointInRings(x, y, target.rings)) continue;
      inside++;
      let hit = false;
      for (const object of near) {
        if (object.plan.some((g) => x >= g.box[0]! && x <= g.box[2]! && y >= g.box[1]! && y <= g.box[3]! && pointInRings(x, y, [g.xy]))) {
          per.set(object, (per.get(object) ?? 0) + 1);
          hit = true;
        }
      }
      if (hit) covered++;
    }
  }
  const parts = [...per].map(([object, n]) => ({ object, share: n / Math.max(1, inside) })).sort((a, b) => b.share - a.share);
  return { target, inside, share: inside ? covered / inside : 0, parts };
});

const pct = (v: number): string => `${Math.round(v * 100)}%`;
const named = coverage.filter((c) => c.target.name).sort((a, b) => a.target.name.localeCompare(b.target.name));
const full = coverage.filter((c) => c.share >= 0.8).length;
const partial = coverage.filter((c) => c.share >= 0.2 && c.share < 0.8).length;

console.log(`### ${label}

| Tile | Building objects | Ground extent (MTM 8: min E, min N, max E, max N) | srsName |
|---|---:|---|---|
${tiles.join("\n")}

OSM buildings checked (centre inside the McGill grounds outline, plus the named extras): ${coverage.length}. At least 80% covered: ${full}; 20 to 80%: ${partial}; under 20%: ${coverage.length - full - partial}.

| OSM building (named only) | Covered | Tiles of objects holding >= 3% |
|---|---:|---|
${named.map((c) => `| ${c.target.name} (${c.target.id}) | ${pct(c.share)} | ${[...new Set(c.parts.filter((p) => p.share >= 0.03).map((p) => p.object.tile))].join(", ")} |`).join("\n")}
`);

// Quality of the objects that cover the three landmarks.
const dsm = readSurface(PATHS.rawSurface).window;
const sub = (a: number[], b: number[]): number[] => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!];
function quality(object: CityObject) {
  let vertices = 0;
  let triangles = 0;
  let tiny = 0;
  let worstPlane = 0;
  let offPlane = 0;
  const edges = new Map<string, number>();
  for (const polygon of object.polygons) {
    const loops = polygon.rings.map((ring) => {
      const points: number[][] = [];
      for (let i = 0; i < ring.length; i += 3) points.push([ring[i]!, ring[i + 1]!, ring[i + 2]!]);
      if (points.length > 1 && points[0]!.every((v, k) => v === points.at(-1)![k])) points.pop();
      return points;
    });
    const outer = loops[0]!;
    vertices += loops.reduce((n, l) => n + l.length, 0);
    triangles += Math.max(0, loops.reduce((n, l) => n + l.length, 0) + 2 * (loops.length - 1) - 2);
    const origin = outer[0]!;
    // Newell's method around the first vertex, so large coordinates do not lose precision.
    const normal = [0, 0, 0];
    const centre = [0, 0, 0];
    for (let i = 0; i < outer.length; i++) {
      const a = sub(outer[i]!, origin);
      const b = sub(outer[(i + 1) % outer.length]!, origin);
      normal[0]! += (a[1]! - b[1]!) * (a[2]! + b[2]!);
      normal[1]! += (a[2]! - b[2]!) * (a[0]! + b[0]!);
      normal[2]! += (a[0]! - b[0]!) * (a[1]! + b[1]!);
      for (let k = 0; k < 3; k++) centre[k]! += a[k]! / outer.length;
    }
    const length = Math.hypot(...normal);
    if (length / 2 < 0.01) tiny++;
    else {
      const deviation = Math.max(...outer.map((p) => Math.abs(sub(sub(p, origin), centre).reduce((s, v, k) => s + (v * normal[k]!) / length, 0))));
      worstPlane = Math.max(worstPlane, deviation);
      if (deviation > 0.1) offPlane++;
    }
    for (const loop of loops) {
      for (let i = 0; i < loop.length; i++) {
        const ends = [loop[i]!, loop[(i + 1) % loop.length]!].map((p) => p.map((v) => v.toFixed(3)).join(",")).sort();
        if (ends[0] !== ends[1]) edges.set(ends.join("|"), (edges.get(ends.join("|")) ?? 0) + 1);
      }
    }
  }
  const twice = [...edges.values()].filter((n) => n === 2).length / edges.size;
  const count = (kind: Kind): number => object.polygons.filter((p) => p.kind === kind).length;
  return { vertices, triangles, tiny, worstPlane, offPlane, twice, roof: count("RoofSurface"), wall: count("WallSurface"), ground: count("GroundSurface") };
}

/** LOD2 roof height minus the surface model, on a 1 m grid inside one OSM outline. No datum conversion. */
function roofDifferences(rings: number[][], parts: CityObject[]) {
  const roofs = parts.flatMap((o) => o.polygons.filter((p) => p.kind === "RoofSurface")).map((p) => {
    const ring = p.rings[0]!;
    const xy = planOf(ring);
    return { ring, xy, box: bounds2d(xy) };
  });
  const [x0, y0, x1, y1] = bounds2d(rings.flat());
  const out: number[] = [];
  for (let y = Math.floor(y0!) + 0.5; y < y1!; y++) {
    for (let x = Math.floor(x0!) + 0.5; x < x1!; x++) {
      if (!pointInRings(x, y, rings)) continue;
      let top = -Infinity;
      for (const roof of roofs) {
        if (x < roof.box[0]! || x > roof.box[2]! || y < roof.box[1]! || y > roof.box[3]! || !pointInRings(x, y, [roof.xy])) continue;
        const o = roof.ring.slice(0, 3);
        const normal = [0, 0, 0];
        const n = roof.ring.length / 3;
        for (let i = 0; i < n; i++) {
          const a = sub(roof.ring.slice(i * 3, i * 3 + 3), o);
          const j = (i + 1) % n;
          const b = sub(roof.ring.slice(j * 3, j * 3 + 3), o);
          normal[0]! += (a[1]! - b[1]!) * (a[2]! + b[2]!);
          normal[1]! += (a[2]! - b[2]!) * (a[0]! + b[0]!);
          normal[2]! += (a[0]! - b[0]!) * (a[1]! + b[1]!);
        }
        if (Math.abs(normal[2]!) < 0.2 * Math.hypot(...normal)) continue;
        top = Math.max(top, o[2]! - (normal[0]! * (x - o[0]!) + normal[1]! * (y - o[1]!)) / normal[2]!);
      }
      if (top === -Infinity) continue;
      const [lon, lat] = mtm.inverse([x, y]) as [number, number];
      const { e, n } = toSource({ lat, lon });
      const surface = sampleWindow(dsm, e, n);
      if (surface !== null) out.push(top - surface);
    }
  }
  return out.sort((a, b) => a - b);
}

console.log(`#### ${label}: objects covering the three sample landmarks

| OSM building | Object (tile) | Share | Roof / wall / ground polygons | Vertices | Triangles if fanned | GML characters | Polygons under 0.01 m2 | Polygons over 0.1 m off-plane (max m) | Edges shared by exactly two polygons |
|---|---|---:|---|---:|---:|---:|---:|---|---:|`);
const summaries: string[] = [];
for (const name of LANDMARKS) {
  const entry = coverage.find((c) => c.target.name === name);
  if (!entry) continue;
  const parts = entry.parts.filter((p) => p.share >= 0.05);
  for (const { object, share } of parts) {
    const q = quality(object);
    console.log(`| ${name} | ${object.id} (${object.tile}) | ${pct(share)} | ${q.roof} / ${q.wall} / ${q.ground} | ${q.vertices} | ${q.triangles} | ${object.bytes} | ${q.tiny} | ${q.offPlane} (${q.worstPlane.toFixed(2)}) | ${pct(q.twice)} |`);
  }
  const d = roofDifferences(entry.target.rings, parts.map((p) => p.object));
  const at = (list: number[], p: number): number => list[Math.round((list.length - 1) * p)]!;
  const median = at(d, 0.5);
  const spread = d.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
  summaries.push(`| ${name} | ${d.length} | ${median.toFixed(2)} | ${at(spread, 0.5).toFixed(2)} | ${at(spread, 0.9).toFixed(2)} | ${((spread.filter((v) => v > 2).length / spread.length) * 100).toFixed(0)}% |`);
}
console.log(`
LOD2 roof minus the 2023 surface model (heights in different datums, not converted; trees over roofs count as differences):

| OSM building | 1 m samples | Median m | Median spread m | p90 spread m | Samples over 2 m from the median |
|---|---:|---:|---:|---:|---:|
${summaries.join("\n")}
`);
