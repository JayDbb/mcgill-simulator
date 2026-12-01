/** DATA-101: ring normalization, classification, outer terrain, the review report and the CI gate. */
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { decodeOuter, encodeOuter, openOuter, validateOuter } from "../src/pack/outerPack.ts";
import type { Manifest, PackFile } from "../src/pack/schema.ts";
import { validateWorld } from "../src/pack/validate.ts";
import { decodeWorld, encodeWorld } from "../src/pack/worldPack.ts";
import { archetypeOf, styleOf } from "../tools/pipeline/classify.ts";
import { overlaps } from "../tools/pipeline/geometryReport.ts";
import { normalize, signedArea, type OsmElement } from "../tools/pipeline/normalize.ts";
import { buildOutputs, checkOutputs, type Outputs } from "../tools/pipeline/outputs.ts";
import { blockMean } from "../tools/pipeline/terrain/outer.ts";
import { box, loadRealWorld, readManifest } from "./helpers.ts";

const p = (north: number, east: number) => ({ lat: 45.5 + north / 10_000, lon: -73.57 + east / 10_000 });
/** A closed square from (a, a) to (b, b). */
const loop = (a: number, b: number) => [p(a, a), p(a, b), p(b, b), p(b, a), p(a, a)];
const way = (id: number, geometry = loop(0, 1), tags: Record<string, string> = { building: "yes" }): OsmElement =>
  ({ type: "way", id, tags, geometry });
const relation = (id: number, members: [string, ReturnType<typeof loop>][]): OsmElement => ({
  type: "relation", id, tags: { building: "yes", type: "multipolygon" },
  members: members.map(([role, geometry]) => ({ type: "way", role, geometry })),
});
const problems = (elements: OsmElement[]): string[] =>
  normalize(elements, {}).report.issues.map((i) => `${i.id} ${i.severity}: ${i.problem}`);

describe("footprint normalization", () => {
  it("orders each outer ring before its holes and gives them opposite winding, whatever the source did", () => {
    const hole = loop(2, 3);
    for (const [outer, inner] of [[loop(0, 5), hole], [[...loop(0, 5)].reverse(), [...hole].reverse()]] as const) {
      const [building] = normalize([relation(1, [["inner", inner], ["outer", outer]])], {}).buildings;
      const areas = building!.rings.map((r) => signedArea(r));
      expect(areas[0]).toBeGreaterThan(0);
      expect(areas[1]).toBeLessThan(0);
      expect(areas[0]).toBeGreaterThan(-areas[1]!);
    }
  });

  it("removes zero-width spikes and says so", () => {
    const spiked = [p(0, 0), p(0, 1), p(0, 2), p(0, 1), p(1, 1), p(1, 0), p(0, 0)];
    const { buildings, report } = normalize([way(1, spiked)], {});
    expect(buildings[0]!.rings[0]!.length / 2).toBe(4);
    expect(report.issues).toEqual([{ id: "way/1", severity: "repaired", problem: "removed 1 zero-width spike(s) from an outer ring" }]);
  });

  it("drops a bad hole and keeps the building", () => {
    const elements = [
      relation(1, [["outer", loop(0, 5)], ["inner", loop(8, 9)]]),
      relation(2, [["outer", loop(0, 5)], ["inner", loop(2, 3).slice(0, 3)]]),
    ];
    expect(normalize(elements, {}).buildings.map((b) => b.rings.length)).toEqual([1, 1]);
    expect(problems(elements)).toEqual([
      "relation/1 dropped: inner ring lies outside every outer ring",
      "relation/2 dropped: inner members do not close into rings",
    ]);
  });

  it("reports every missing or invalid element", () => {
    const flat = [p(0, 0), p(0, 1), p(0, 2), p(0, 0)];
    const bowtie = [p(0, 0), p(2, 2), p(0, 2), p(2, 0), p(0, 0)];
    const text = problems([
      way(1, []),
      way(2, loop(0, 1).slice(0, 4)),
      way(3, flat),
      way(4, bowtie),
      relation(5, [["inner", loop(0, 1)]]),
      relation(6, [["outer", loop(0, 5)], ["outer", loop(2, 3)]]),
      { type: "way", id: 7, tags: { highway: "footway" }, geometry: [p(0, 0), p(0, 0)] },
    ]).join("\n");
    for (const expected of [
      "way/1 dropped: no geometry", "way/2 dropped: way is not a closed ring", "way/3 dropped: outer ring",
      "way/4 invalid: a ring crosses itself", "relation/5 dropped: relation has no outer way",
      "relation/6 invalid: a ring tagged outer nests as a hole", "way/7 dropped: way has fewer than 2 distinct points",
    ]) expect(text).toContain(expected);
  });

  it("estimates the ground two footprints share", () => {
    const [found, ...rest] = overlaps([box("a", 0, 0, 10, 10), box("b", 6, 0, 16, 10), box("c", 20, 0, 30, 10)]);
    expect([found!.a.id, found!.b.id, found!.area]).toEqual(["a", "b", 40]);
    expect(rest).toEqual([]);
  });
});

describe("facade and roof classification", () => {
  it("reads the building tag, then amenity, and otherwise says nothing", () => {
    expect(archetypeOf({ building: "apartments", amenity: "university" })).toBe("residential");
    expect(archetypeOf({ building: "yes", amenity: "library" })).toBe("academic");
    expect(archetypeOf({ building: "yes", name: "Redpath Museum" })).toBe("unclassified");
  });

  it("records only tagged facts", () => {
    expect(styleOf({ building: "yes" })).toEqual({ archetype: "unclassified" });
    expect(styleOf({ building: "office", "roof:shape": "quadruple_saltbox", material: "limestone", "roof:material": "copper", start_date: "1974-05" }))
      .toEqual({ archetype: "commercial", roofShape: "other", wall: "stone", roofMaterial: "copper", startYear: 1974 });
    expect(styleOf({ "building:material": "glass", material: "brick", start_date: "C19" })).toEqual({ archetype: "unclassified", wall: "glass" });
  });

  it("is required and checked in the pack", async () => {
    const world = await loadRealWorld();
    const [first, second, ...others] = world.buildings;
    const broken = { ...world, buildings: [{ ...first!, style: undefined }, { ...second!, style: { archetype: "castle" as never, wall: "cheese" as never } }, ...others] };
    const text = validateWorld(broken, readManifest()).join("\n");
    for (const expected of ["no facade classification", "unknown archetype", "unknown wall material"]) expect(text).toContain(expected);
  });
});

describe("outer terrain", () => {
  it("averages blocks and never fills a gap", () => {
    const data = Float32Array.of(1, 3, 10, 10, 5, 7, 10, -32767);
    const mean = blockMean({ left: 0, top: 2, resX: 1, resY: 1, cols: 4, rows: 2, noData: -32767, data }, 2);
    expect([mean.cols, mean.rows, mean.resX, mean.data[0]]).toEqual([2, 1, 2, 4]);
    expect(mean.data[1]).toBeNaN();
  });

  it("surrounds the campus on the inner grid's lattice and height reference", async () => {
    const world = await loadRealWorld();
    const manifest = readManifest();
    const outer = await openOuter(new Uint8Array(readFileSync(`public/data/pack/${manifest.outerTerrain.pack.file}`)), manifest);
    expect(outer.originElevation).toBe(world.terrain.originElevation);
    const cells = (world.terrain.minX - outer.minX) / outer.cellSize;
    expect(cells).toBeCloseTo(Math.round(cells), 6);
    expect(decodeOuter(encodeOuter(outer))).toEqual(outer);
    expect(world.terrain.minX - outer.minX).toBeGreaterThan(1500);
  });

  it("rejects broken grids", async () => {
    const manifest = readManifest();
    const outer = await openOuter(new Uint8Array(readFileSync("public/data/pack/terrain-outer.pack.gz")), manifest);
    const heights = outer.heights.slice();
    heights[0] = NaN;
    heights[1] = -32767;
    const text = validateOuter({ ...outer, heights, minX: 0, cols: outer.cols - 1 }, manifest).join("\n");
    for (const expected of ["does not match cols x rows", "non-finite", "implausible", "does not surround", "disagree on the grid"]) {
      expect(text).toContain(expected);
    }
  });
});

describe("CI gate on a copy of the committed outputs", () => {
  let fresh: Outputs;
  beforeAll(() => {
    fresh = buildOutputs();
  });

  /** Copies the packs and reports, applies `damage`, and returns what the gate says. */
  async function gate(damage: (packDir: string, reportDir: string) => void): Promise<string> {
    const root = mkdtempSync(join(tmpdir(), "gate-"));
    const [packDir, reportDir] = [join(root, "pack"), join(root, "reports")];
    cpSync("public/data/pack", packDir, { recursive: true });
    cpSync("data/reports", reportDir, { recursive: true });
    try {
      damage(packDir, reportDir);
      return (await checkOutputs(packDir, reportDir, fresh)).join("\n");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
  const editManifest = (dir: string, edit: (manifest: Manifest) => void): void => {
    const path = join(dir, "manifest.json");
    const manifest = JSON.parse(readFileSync(path, "utf8")) as Manifest;
    edit(manifest);
    writeFileSync(path, JSON.stringify(manifest));
  };
  /** Replaces a pack and makes the manifest agree, so only the content is wrong. */
  const replace = (dir: string, entry: (m: Manifest) => PackFile, change: (decoded: Uint8Array) => Uint8Array): void =>
    editManifest(dir, (manifest) => {
      const file = join(dir, entry(manifest).file);
      const decoded = change(new Uint8Array(gunzipSync(readFileSync(file))));
      const compressed = gzipSync(decoded);
      writeFileSync(file, compressed);
      const sha = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
      Object.assign(entry(manifest), { bytes: compressed.length, sha256: sha(compressed), decodedBytes: decoded.length, decodedSha256: sha(decoded) });
    });

  it("accepts an untouched copy", async () => {
    expect(await gate(() => {})).toBe("");
  });

  it.each(["world.pack.gz", "terrain-outer.pack.gz"])("rejects a damaged or missing %s", async (file) => {
    const damaged = await gate((dir) => {
      const bytes = readFileSync(join(dir, file));
      bytes[bytes.length - 1]! ^= 1;
      writeFileSync(join(dir, file), bytes);
    });
    expect(damaged).toContain(`${file}: compressed pack does not match`);
    expect(await gate((dir) => rmSync(join(dir, file)))).toContain(`${file}: ENOENT`);
  });

  it("rejects a consistent but stale world pack", async () => {
    const text = await gate((dir) => replace(dir, (m) => m.pack, (decoded) => {
      const world = decodeWorld(decoded);
      return encodeWorld({ ...world, buildings: [{ ...world.buildings[0]!, height: 99 }, ...world.buildings.slice(1)] });
    }));
    expect(text).toBe("Packs are stale: inputs or pipeline changed. Run npm run data:build");
  });

  it("rejects a consistent but invalid outer pack", async () => {
    const text = await gate((dir) => replace(dir, (m) => m.outerTerrain.pack, (decoded) => {
      const outer = decodeOuter(decoded);
      outer.heights[0] = -32767;
      return encodeOuter(outer);
    }));
    expect(text).toContain("outer terrain heights are implausible");
    expect(text).toContain("stale");
  });

  it("rejects edited provenance, stale reports and stray files", async () => {
    expect(await gate((dir) => editManifest(dir, (m) => void (m.sources[0]!.retrievedAt = "2020-01-01")))).toContain("stale");
    for (const file of ["geometry-review.md", "building-heights.md", "osm-quality.md"]) {
      const text = await gate((_, dir) => writeFileSync(join(dir, file), `edited\n${readFileSync(join(dir, file), "utf8")}`));
      expect(text).toBe(`${file}: report is missing or stale. Run npm run data:build`);
    }
    expect(await gate((dir) => writeFileSync(join(dir, "old.pack.gz"), "x"))).toBe("old.pack.gz: not listed in the manifest");
    expect(await gate((dir) => writeFileSync(join(dir, "manifest.json"), "{"))).toContain("manifest cannot be read");
  });

  it("does not compare compressed sizes, which depend on the zlib version", async () => {
    const text = await gate((_, dir) => {
      const path = join(dir, "osm-quality.md");
      writeFileSync(path, readFileSync(path, "utf8").replace(/(TPK1, byte shuffle \| \d+ \| )\d+/, "$11"));
    });
    expect(text).toBe("");
  });
});
