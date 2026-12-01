/** PERF-501.1 and ART-102.2: the arithmetic behind the performance and camera-move reports. */
import { crc32, deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readPng } from "../tools/perf/png.ts";
import { annotatedCrop } from "../tools/perf/pngwrite.ts";
import { edgeMask, flickerMap, shimmer } from "../tools/perf/shimmer.ts";
import { along, summary } from "../tools/perf/stats.ts";

/** Frames of a one-row picture: `at(frame)` gives the brightness of each pixel. */
const film = (frames: number, at: (frame: number) => number[]): Float32Array[] =>
  Array.from({ length: frames }, (_, frame) => Float32Array.from(at(frame)));

describe("shimmer", () => {
  it("is zero for a still picture", () => {
    expect(shimmer(film(10, () => [0, 128, 255]))).toEqual({ meanChange: 0, changing: 0, flickering: 0 });
  });

  it("counts an edge that moves across once as a step, not a flicker", () => {
    // A dark-to-light edge crossing four pixels, one every other frame.
    const result = shimmer(film(12, (t) => [0, 1, 2, 3].map((x) => (t > x * 2 ? 200 : 0))));
    expect(result.changing).toBeGreaterThan(0);
    expect(result.flickering).toBe(0);
  });

  it("counts a thin line that pops on and off as flicker", () => {
    const result = shimmer(film(12, (t) => [t % 2 ? 200 : 0, 0]));
    expect(result.changing).toBe(50);
    expect(result.flickering).toBe(50);
  });

  it("ignores steps too faint to see and refuses too few frames", () => {
    expect(shimmer(film(12, (t) => [t % 2 ? 10 : 0])).flickering).toBe(0);
    expect(() => shimmer(film(3, () => [0]))).toThrow();
  });
});

describe("readPng", () => {
  it("undoes every row filter", () => {
    // Two RGB pixels per row; each row is stored with another of the five filters.
    const rows = [[10, 20, 30, 40, 50, 60], [11, 22, 33, 44, 55, 66], [12, 24, 36, 48, 60, 72], [9, 8, 7, 6, 5, 4], [200, 100, 50, 25, 12, 6]];
    const raw: number[] = [];
    rows.forEach((row, y) => {
      raw.push(y);
      row.forEach((value, x) => {
        const a = x >= 3 ? row[x - 3]! : 0;
        const b = y ? rows[y - 1]![x]! : 0;
        const c = y && x >= 3 ? rows[y - 1]![x - 3]! : 0;
        const p = a + b - c;
        const nearest = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a
          : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
        raw.push((value - [0, a, b, (a + b) >> 1, nearest][y]!) & 255);
      });
    });
    const chunk = (type: string, body: Buffer): Buffer => {
      const named = Buffer.concat([Buffer.from(type, "latin1"), body]);
      const out = Buffer.alloc(named.length + 8);
      out.writeUInt32BE(body.length, 0);
      named.copy(out, 4);
      out.writeUInt32BE(crc32(named), named.length + 4);
      return out;
    };
    const header = Buffer.alloc(13);
    header.writeUInt32BE(2, 0);
    header.writeUInt32BE(rows.length, 4);
    header.set([8, 2, 0, 0, 0], 8);
    const image = readPng(Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header),
      chunk("IDAT", deflateSync(Buffer.from(raw))), chunk("IEND", Buffer.alloc(0)),
    ]));
    expect([image.width, image.height]).toEqual([2, 5]);
    const expected = rows.flatMap((row) => [0, 3].map((i) => 0.2126 * row[i]! + 0.7152 * row[i + 1]! + 0.0722 * row[i + 2]!));
    expected.forEach((value, i) => expect(image.luma[i]).toBeCloseTo(value, 3));
  });
});

describe("route and summaries", () => {
  it("walks a polyline by distance and faces onward", () => {
    const path = [[0, 0], [0, -10], [10, -10]] as const;
    expect(along(path, 4)).toEqual({ x: 0, z: -4, yaw: 0 });
    const turned = along(path, 15);
    expect([turned.x, turned.z]).toEqual([5, -10]);
    expect(turned.yaw).toBeCloseTo(Math.PI / 2);
    expect(along(path, 99).x).toBe(10);
  });

  it("summarises samples", () => {
    expect(summary([])).toBeNull();
    expect(summary(Array.from({ length: 101 }, (_, i) => i))).toMatchObject({ median: 50, p95: 95, p99: 99, max: 100, mean: 50 });
  });
});

describe("edge scoring (ART-102.2)", () => {
  it("marks both sides of an edge and nothing in flat areas", () => {
    const mask = edgeMask(Float32Array.from([0, 0, 0, 200, 200, 200]), 6);
    expect([...mask]).toEqual([0, 0, 1, 1, 0, 0]);
  });

  it("scores only the masked pixels, as shares of those pixels", () => {
    // Pixel 0 pops on and off; pixel 1 is still. Scored alone, pixel 0 flickers in half the frames.
    const frames = film(12, (t) => [t % 2 ? 200 : 0, 0]);
    expect(shimmer(frames, Uint8Array.from([0, 1])).flickering).toBe(0);
    expect(shimmer(frames, Uint8Array.from([1, 0])).flickering).toBe(100);
    expect(shimmer(frames, Uint8Array.from([0, 0]))).toEqual({ meanChange: 0, changing: 0, flickering: 0 });
  });

  it("maps where flicker happened and draws it into a readable crop", () => {
    const frames = film(12, (t) => [t % 2 ? 200 : 0, 0, 90, 90]);
    const map = flickerMap(frames);
    expect(map[0]).toBeGreaterThan(0);
    expect(map[1]).toBe(0);
    const png = readPng(annotatedCrop(Float32Array.from([0, 0, 90, 90]), 4, { x: 0, y: 0, w: 4, h: 1 }, 2, map));
    expect([png.width, png.height]).toEqual([8, 2]);
  });
});
