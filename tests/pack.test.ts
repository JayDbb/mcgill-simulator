import { describe, expect, it } from "vitest";
import { decodePack, encodePack, type PackArray } from "../src/pack/format.ts";
import { openPack } from "../src/pack/openPack.ts";
import { sha256, validateWorld } from "../src/pack/validate.ts";
import { decodeWorld, encodeWorld } from "../src/pack/worldPack.ts";
import { loadRealWorld, readManifest, readPackBytes } from "./helpers.ts";

const samples: Record<string, PackArray> = {
  i8: Int8Array.of(-128, 0, 127),
  u8: Uint8Array.of(0, 255, 7),
  i16: Int16Array.of(-32768, 1, 32767),
  u16: Uint16Array.of(0, 65535),
  i32: Int32Array.of(-2147483648, 2147483647),
  u32: Uint32Array.of(0, 4294967295),
  f32: Float32Array.of(-1.5, 0, 3.25, 1e20),
  f64: Float64Array.of(Math.PI, -1e300),
  empty: new Float32Array(0),
};

describe("TPK1 container", () => {
  it.each([true, false])("round-trips every typed-array type (shuffle=%s)", (shuffle) => {
    const { meta, arrays } = decodePack(encodePack({ name: "Édifice" }, samples, shuffle));
    expect(meta).toEqual({ name: "Édifice" });
    expect(arrays).toEqual(samples);
  });

  it("decodes from a view with a non-zero byte offset", () => {
    const encoded = encodePack(null, samples);
    const padded = new Uint8Array(encoded.length + 3);
    padded.set(encoded, 3);
    expect(decodePack(padded.subarray(3)).arrays).toEqual(samples);
  });

  it("rejects a bad magic number and truncation", () => {
    const encoded = encodePack(null, samples);
    const wrong = encoded.slice();
    wrong[0] = 0;
    expect(() => decodePack(wrong)).toThrow("Not a TPK1 pack");
    expect(() => decodePack(encoded.subarray(0, 12))).toThrow("Truncated");
    expect(() => decodePack(encoded.subarray(0, encoded.length - 16))).toThrow("out of range");
  });
});

describe("committed world pack", () => {
  it("opens, validates and survives a re-encode", async () => {
    const world = await loadRealWorld();
    expect(validateWorld(world, readManifest())).toEqual([]);
    expect(decodeWorld(encodeWorld(world))).toEqual(world);
  });

  it("is rejected when its bytes or manifest hash do not match", async () => {
    const manifest = readManifest();
    manifest.pack.decodedSha256 = "0".repeat(64);
    await expect(openPack(readPackBytes(), manifest)).rejects.toThrow("does not match");
  });

  it("reports semantic problems", async () => {
    const world = await loadRealWorld();
    const manifest = readManifest();
    const broken = {
      ...world,
      buildings: [
        ...world.buildings.filter((b) => b.id !== "way/21340756"),
        { id: "way/1", height: -3, heightSource: "default" as const, solid: true, rings: [Float32Array.of(0, 0, 1, 1)] },
        { id: "way/1", height: 5, heightSource: "default" as const, solid: true, rings: [Float32Array.of(0, 0, 1e6, 0, 0, 1)] },
      ],
    };
    const text = validateWorld(broken, { ...manifest, sources: [] }).join("\n");
    for (const expected of ["Arts Building", "implausible height", "fewer than 3", "duplicate id", "out of range", "no data provenance", "manifest says"]) {
      expect(text).toContain(expected);
    }
  });

  it("flags non-finite terrain and a synthetic mismatch", async () => {
    const world = await loadRealWorld();
    const heights = world.terrain.heights.slice();
    heights[0] = NaN;
    const text = validateWorld({ ...world, terrain: { ...world.terrain, heights, synthetic: true } }, readManifest()).join("\n");
    expect(text).toContain("non-finite");
    expect(text).toContain("disagree on synthetic");
  });

  it("rejects bad numbers, enums and placement", async () => {
    const world = await loadRealWorld();
    const manifest = readManifest();
    const [building, ...buildings] = world.buildings;
    const [area, ...areas] = world.areas;
    const [way, ...ways] = world.ways;
    const text = validateWorld({
      ...world,
      origin: { lat: 0, lon: 0 },
      bounds: { ...world.bounds, minX: NaN },
      terrain: { ...world.terrain, minX: NaN },
      buildings: [{ ...building!, solid: 1 as never, heightSource: "guess" as never }, ...buildings],
      areas: [{ ...area!, kind: "lava" as never, rings: [Float32Array.of(NaN, 0, 1, 0, 0, 1, 2)] }, ...areas],
      ways: [{ ...way!, kind: "rail" as never }, ...ways],
    }, manifest).join("\n");
    for (const expected of [
      "bounds are invalid", "disagree on bounds", "disagree on origin", "terrain placement", "solid is not a boolean",
      "unknown heightSource", "unknown area kind", "non-finite coordinates", "unpaired coordinate", "unknown way kind",
    ]) expect(text).toContain(expected);
  });

  it("refuses to open a correctly hashed pack with invalid content", async () => {
    const world = await loadRealWorld();
    const bytes = encodeWorld({ ...world, buildings: [{ ...world.buildings[0]!, height: -1 }, ...world.buildings.slice(1)] });
    const manifest = readManifest();
    manifest.pack = { ...manifest.pack, decodedBytes: bytes.length, decodedSha256: await sha256(bytes) };
    await expect(openPack(bytes, manifest)).rejects.toThrow("implausible height");
  });

  it("rejects real terrain without an origin elevation, and NoData-like heights", async () => {
    const world = await loadRealWorld();
    const heights = world.terrain.heights.slice();
    heights[5] = -32767;
    const text = validateWorld({ ...world, terrain: { ...world.terrain, heights, originElevation: undefined } }, readManifest()).join("\n");
    expect(text).toContain("no origin elevation");
    expect(text).toContain("implausible");
  });

  it("uses real terrain and records its provenance", () => {
    const manifest = readManifest();
    expect(manifest.terrainSynthetic).toBe(false);
    expect(manifest.sources.map((s) => s.license).join(" ")).toContain("Open Government Licence");
    expect(manifest.sources.map((s) => s.license).join(" ")).toContain("ODbL");
  });
});
