/**
 * DATA-001.3: point density and classes of the Montreal 2015 LiDAR over the campus.
 * Reads uncompressed LAS files (downloaded separately; not committed) with no extra libraries.
 * Usage: node tools/analysis/lidar-density.ts <tile.las> [...]
 */
import { closeSync, openSync, readFileSync, readSync, statSync } from "node:fs";
import { basename } from "node:path";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import proj4 from "proj4";
import { CAMPUS_BBOX } from "../../src/core/coords.ts";
import { closestOnSegment, pointInRings } from "../../src/core/geometry2d.ts";
import type { OsmElement } from "../pipeline/normalize.ts";
import { PATHS } from "../pipeline/paths.ts";

/** NAD83(CSRS) / MTM zone 8. The 1-2 m difference from OSM's WGS84 is ignored, as in the pipeline. */
const MTM8 = "+proj=tmerc +lat_0=0 +lon_0=-73.5 +k=0.9999 +x_0=304800 +y_0=0 +ellps=GRS80 +units=m +no_defs";
const forward = proj4("+proj=longlat +ellps=GRS80 +no_defs", MTM8);
const project = (lat: number, lon: number): [number, number] => forward.forward([lon, lat]) as [number, number];

const { south, west, north, east } = CAMPUS_BBOX;
const boxRing = [[south, west], [south, east], [north, east], [north, west]].flatMap(([la, lo]) => project(la!, lo!));

const readOsm = (path: string): OsmElement[] =>
  (JSON.parse(gunzipSync(readFileSync(path)).toString("utf8")) as { elements: OsmElement[] }).elements;
const ringOf = (e: OsmElement): number[] => e.geometry!.flatMap((p) => project(p.lat, p.lon));
const grounds = readOsm(fileURLToPath(new URL("../../data/raw/osm-barriers.json.gz", import.meta.url)))
  .find((e) => e.type === "way" && e.id === 19912449)!;
const groundsRing = ringOf(grounds);
const buildings = readOsm(PATHS.rawOsm)
  .filter((e) => e.type === "way" && e.tags?.building && e.geometry && e.tags.building !== "roof" && e.tags.location !== "underground")
  .map(ringOf);

/** 1 m cells over the box's envelope: 0 outside, bit 1 in box, bit 2 on the grounds, bit 4 open (not within 1 m of a building). */
const xs = boxRing.filter((_, i) => i % 2 === 0);
const ys = boxRing.filter((_, i) => i % 2 === 1);
const x0 = Math.floor(Math.min(...xs));
const y0 = Math.floor(Math.min(...ys));
const W = Math.ceil(Math.max(...xs)) - x0;
const H = Math.ceil(Math.max(...ys)) - y0;
const area = new Uint8Array(W * H);
for (let r = 0; r < H; r++) {
  for (let c = 0; c < W; c++) {
    const x = x0 + c + 0.5;
    const y = y0 + r + 0.5;
    if (pointInRings(x, y, [boxRing])) area[r * W + c] = 1 | (pointInRings(x, y, [groundsRing]) ? 2 : 0) | 4;
  }
}
for (const ring of buildings) {
  const bx = ring.filter((_, i) => i % 2 === 0);
  const by = ring.filter((_, i) => i % 2 === 1);
  for (let r = Math.max(0, Math.floor(Math.min(...by)) - y0 - 1); r < Math.min(H, Math.ceil(Math.max(...by)) - y0 + 1); r++) {
    for (let c = Math.max(0, Math.floor(Math.min(...bx)) - x0 - 1); c < Math.min(W, Math.ceil(Math.max(...bx)) - x0 + 1); c++) {
      const x = x0 + c + 0.5;
      const y = y0 + r + 0.5;
      let near = pointInRings(x, y, [ring]);
      for (let i = 0; !near && i < ring.length / 2; i++) {
        const j = (i + 1) % (ring.length / 2);
        const p = closestOnSegment(x, y, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
        near = Math.hypot(x - p.x, y - p.z) < 1;
      }
      if (near) area[r * W + c]! &= ~4;
    }
  }
}

const totals = { all: new Map<number, number>(), box: new Map<number, number>(), grounds: new Map<number, number>() };
const add = (map: Map<number, number>, k: number): void => void map.set(k, (map.get(k) ?? 0) + 1);
const perCell = new Uint16Array(W * H);
const groundPerCell = new Uint16Array(W * H);
const firstPerCell = new Uint16Array(W * H);
const headers: string[] = [];

for (const path of process.argv.slice(2)) {
  const fd = openSync(path, "r");
  const head = Buffer.alloc(375);
  readSync(fd, head, 0, 375, 0);
  if (head.toString("ascii", 0, 4) !== "LASF") throw new Error(`${path} is not a LAS file`);
  const version = `${head[24]}.${head[25]}`;
  const offset = head.readUInt32LE(96);
  const vlrCount = head.readUInt32LE(100);
  const format = head[104]!;
  const length = head.readUInt16LE(105);
  if (format & 0xc0) throw new Error(`${path} is compressed`);
  const count = version === "1.4" ? Number(head.readBigUInt64LE(247)) : head.readUInt32LE(107);
  const size = statSync(path).size;
  if (count <= 0 || length < 20 || offset + count * length > size) throw new Error(`${path}: header does not match the file size`);
  const [sx, sy] = [head.readDoubleLE(131), head.readDoubleLE(139)];
  const [ox, oy] = [head.readDoubleLE(155), head.readDoubleLE(163)];
  const bbox = [head.readDoubleLE(187), head.readDoubleLE(179), head.readDoubleLE(203), head.readDoubleLE(195)];
  const day = head.readUInt16LE(90);
  const year = head.readUInt16LE(92);
  const vlrs: string[] = [];
  let at = head.readUInt16LE(94);
  for (let i = 0; i < vlrCount && at + 54 <= offset; i++) {
    const v = Buffer.alloc(54);
    readSync(fd, v, 0, 54, at);
    vlrs.push(`${v.toString("ascii", 2, 18).replace(/\0.*$/s, "")}:${v.readUInt16LE(18)}`);
    at += 54 + v.readUInt16LE(20);
  }
  headers.push(
    `| ${basename(path)} | ${size} | ${version} | ${format} | ${count} | ${bbox[0]!.toFixed(0)} to ${bbox[1]!.toFixed(0)} / ${bbox[2]!.toFixed(0)} to ${bbox[3]!.toFixed(0)} | ${year} day ${day} | ${vlrs.join(", ") || "none"} |`,
  );
  const extended = format >= 6;
  const block = Buffer.alloc(length * 200_000);
  for (let done = 0; done < count; ) {
    const n = Math.min(200_000, count - done);
    if (readSync(fd, block, 0, n * length, offset + done * length) !== n * length) throw new Error(`${path}: short read`);
    for (let i = 0; i < n; i++) {
      const p = i * length;
      const cls = extended ? block[p + 16]! : block[p + 15]! & 31;
      const returnNumber = block[p + 14]! & (extended ? 15 : 7);
      add(totals.all, cls);
      const c = Math.floor(block.readInt32LE(p) * sx + ox) - x0;
      const r = Math.floor(block.readInt32LE(p + 4) * sy + oy) - y0;
      if (c < 0 || r < 0 || c >= W || r >= H) continue;
      const k = r * W + c;
      if (!area[k]) continue;
      add(totals.box, cls);
      if (area[k]! & 2) add(totals.grounds, cls);
      if (perCell[k]! < 65535) perCell[k]!++;
      if (cls === 2 && groundPerCell[k]! < 65535) groundPerCell[k]!++;
      if (returnNumber === 1 && firstPerCell[k]! < 65535) firstPerCell[k]!++;
    }
    done += n;
  }
  closeSync(fd);
}

const NAMES: Record<number, string> = {
  1: "unassigned", 2: "ground", 3: "low vegetation", 4: "medium vegetation", 5: "high vegetation", 6: "building", 7: "low point", 8: "reserved",
};
const sum = (map: Map<number, number>): number => [...map.values()].reduce((a, b) => a + b, 0);
const cells = (mask: number): number[] => {
  const out: number[] = [];
  for (let k = 0; k < area.length; k++) if ((area[k]! & mask) === mask) out.push(k);
  return out;
};
const boxCells = cells(1);
const groundsCells = cells(3);
const quantile = (values: number[], p: number): number => values.sort((a, b) => a - b)[Math.round((values.length - 1) * p)]!;
const share = (list: number[], test: (k: number) => boolean): string => `${((list.filter(test).length / list.length) * 100).toFixed(1)}%`;

const classes = [...new Set(totals.all.keys())].sort((a, b) => a - b);
console.log(`## Files

| File | Bytes | LAS | Point format | Points | Easting / northing (MTM 8) | Header creation | Variable length records |
|---|---:|---|---:|---:|---|---|---|
${headers.join("\n")}

## Classes

| Class | Meaning in the catalogue | All four tiles | Campus box | McGill grounds |
|---:|---|---:|---:|---:|
${classes.map((c) => `| ${c} | ${NAMES[c] ?? "not listed"} | ${totals.all.get(c) ?? 0} | ${totals.box.get(c) ?? 0} | ${totals.grounds.get(c) ?? 0} |`).join("\n")}
| | total | ${sum(totals.all)} | ${sum(totals.box)} | ${sum(totals.grounds)} |

## Density

| Area | m2 | All points per m2 | First returns per m2 | Ground points per m2 | 1 m cells with no point |
|---|---:|---:|---:|---:|---:|
${[["Campus box", boxCells], ["McGill grounds", groundsCells]].map(([label, list]) => {
  const l = list as number[];
  const mean = (a: Uint16Array): string => (l.reduce((n, k) => n + a[k]!, 0) / l.length).toFixed(1);
  return `| ${label} | ${l.length} | ${mean(perCell)} | ${mean(firstPerCell)} | ${mean(groundPerCell)} | ${share(l, (k) => perCell[k] === 0)} |`;
}).join("\n")}

## Ground coverage in open cells (not in or within 1 m of an OSM building way)

| Area | Open 1 m cells | With >= 1 ground point | With >= 4 | Median ground points | 5th percentile |
|---|---:|---:|---:|---:|---:|
${[["Campus box", cells(5)], ["McGill grounds", cells(7)]].map(([label, list]) => {
  const l = list as number[];
  const values = l.map((k) => groundPerCell[k]!);
  return `| ${label} | ${l.length} | ${share(l, (k) => groundPerCell[k]! >= 1)} | ${share(l, (k) => groundPerCell[k]! >= 4)} | ${quantile(values, 0.5)} | ${quantile(values, 0.05)} |`;
}).join("\n")}

Buildings mapped only as relations are not removed from the open cells.`);
