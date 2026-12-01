/** FEAT-101.1: staged downloads with byte progress and readable errors. */
import { readFileSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { downloadCampus, type ByteProgress } from "../src/pack/campusData.ts";
import type { Fetcher } from "../src/pack/fetchBytes.ts";
import { openPack } from "../src/pack/openPack.ts";
import { readManifest, readPackBytes } from "./helpers.ts";

const manifest = readManifest();
const propsBytes = statSync("public/data/props.json").size;
const props = { url: "data/props.json", bytes: propsBytes };

/** A body that arrives in pieces, and may break off. */
function streamed(bytes: Uint8Array, breaksAfter = Infinity): Response {
  let offset = 0;
  return new Response(new ReadableStream({
    pull(controller) {
      if (offset >= breaksAfter) controller.error(new Error("connection reset"));
      else if (offset >= bytes.length) controller.close();
      else controller.enqueue(bytes.slice(offset, (offset += 40_000)));
    },
  }));
}

type Route = () => Response | Promise<Response>;

function server(routes: Record<string, Route> = {}): { fetcher: Fetcher; asked: string[] } {
  const asked: string[] = [];
  const files: Record<string, Route> = {
    "data/pack/manifest.json": () => streamed(new Uint8Array(readFileSync("public/data/pack/manifest.json"))),
    "data/pack/world.pack.gz": () => streamed(readPackBytes()),
    "data/props.json": () => streamed(new Uint8Array(readFileSync("public/data/props.json"))),
    ...routes,
  };
  return { asked, fetcher: async (url) => { asked.push(url); return files[url]!(); } };
}

describe("campus download", () => {
  it("asks for the props before the manifest has answered, and counts every byte", async () => {
    let answer!: () => void;
    const held = new Promise<void>((resolve) => { answer = resolve; });
    const original = server();
    const { fetcher, asked } = server({
      "data/pack/manifest.json": async () => { await held; return original.fetcher("data/pack/manifest.json", {}); },
    });
    const seen: ByteProgress[] = [];
    const download = downloadCampus({ props, fetcher, onProgress: (p) => seen.push(p) });
    expect(asked).toEqual(["data/props.json", "data/pack/manifest.json"]);
    answer();
    const result = await download;
    const total = manifest.pack.bytes + propsBytes;
    expect(seen.at(-1)).toEqual({ loaded: total, total });
    const known = seen.filter((p) => p.total);
    expect(new Set(known.map((p) => p.loaded)).size).toBeGreaterThan(5);
    expect(known.every((p, i) => p.loaded <= p.total && (i === 0 || p.loaded >= known[i - 1]!.loaded))).toBe(true);
    // One total throughout, and none claimed before the pack's first bytes show which size applies.
    expect(new Set(known.map((p) => p.total))).toEqual(new Set([total]));
    expect(seen.slice(0, seen.findIndex((p) => p.total)).every((p) => p.total === 0)).toBe(true);
    expect(result.props?.props.tree.length).toBeGreaterThan(500);
    expect((await openPack(result.pack, result.manifest)).buildings).toHaveLength(manifest.counts.buildings);
  });

  it("counts against the inflated size when the server already inflated the pack", async () => {
    const inflated = new Uint8Array(gunzipSync(readPackBytes()));
    const { fetcher } = server({ "data/pack/world.pack.gz": () => streamed(inflated) });
    const seen: ByteProgress[] = [];
    await downloadCampus({ fetcher, onProgress: (p) => seen.push(p) });
    expect(seen.at(-1)).toEqual({ loaded: manifest.pack.decodedBytes, total: manifest.pack.decodedBytes });
    expect(seen.at(-2)!.loaded).toBeLessThan(manifest.pack.decodedBytes);
  });

  it.each<[string, string, Route, RegExp]>([
    ["a missing manifest", "data/pack/manifest.json", () => new Response("", { status: 404 }), /manifest\.json \(HTTP 404\)/],
    ["a web page instead of the manifest", "data/pack/manifest.json", () => new Response("<!doctype html>"), /manifest\.json is not valid JSON/],
    ["a manifest of another schema", "data/pack/manifest.json",
      () => new Response(JSON.stringify({ ...manifest, schema: 99 })), /schema 99, but this version needs/],
    ["JSON that is not a manifest", "data/pack/manifest.json", () => new Response("null"), /not a world manifest/],
    ["no network", "data/pack/world.pack.gz", () => Promise.reject(new TypeError("Failed to fetch")),
      /Could not download data\/pack\/world\.pack\.gz: the network request failed \(Failed to fetch\)/],
    ["a dropped connection", "data/pack/world.pack.gz", () => streamed(readPackBytes(), 80_000),
      /world\.pack\.gz was interrupted after 80000 bytes \(connection reset\)/],
  ])("explains %s", async (_name, url, route, message) => {
    await expect(downloadCampus({ props, fetcher: server({ [url]: route }).fetcher })).rejects.toThrow(message);
  });

  it.each<[string, (bytes: Uint8Array) => Uint8Array]>([
    ["cut short", (bytes) => bytes.slice(0, bytes.length >> 1)],
    ["with scrambled contents", (bytes) => bytes.map((byte, i) => (i > 100 && i < 4000 ? byte ^ 0x5a : byte))],
  ])("says the pack is damaged when it arrives %s", async (_name, damage) => {
    const bytes = damage(new Uint8Array(readPackBytes()));
    await expect(openPack(bytes, manifest)).rejects.toThrow(/world\.pack\.gz is damaged/);
  });

  it("goes on without props, saying why, and still fills the bar", async () => {
    const { fetcher } = server({ "data/props.json": () => new Response("", { status: 500 }) });
    const seen: ByteProgress[] = [];
    const result = await downloadCampus({ props, fetcher, onProgress: (p) => seen.push(p) });
    expect(result.props).toBeNull();
    expect(result.propsError?.message).toMatch(/props\.json \(HTTP 500\)/);
    expect(result.pack.length).toBe(manifest.pack.bytes);
    expect(seen.at(-1)!.loaded).toBe(seen.at(-1)!.total);
  });

  const empty = { tree: [], lamp: [], bench: [], bin: [], rack: [], bollard: [], cone: [], barrier: [] };
  const sign = { x: 0, z: 0, heading: 0, entries: [{ id: "way/1", fr: "Pavillon", en: null, x: 1, z: 1 }] };

  it.each<[string, unknown, RegExp]>([
    ["no lists", { schema: 1, props: {} }, /props\.tree is not a list/],
    ["no props", { schema: 1, signs: [] }, /props is missing/],
    ["a list of the wrong type", { schema: 1, props: { ...empty, lamp: {} }, signs: [] }, /props\.lamp is not a list/],
    ["a row that is not a row", { schema: 1, props: { ...empty, bin: [null] }, signs: [] }, /props\.bin has a bad row/],
    ["an unknown tree kind", { schema: 1, props: { ...empty, tree: [[0, 0, 0, 99, 1, 0]] }, signs: [] }, /unknown kind/],
    ["no signs", { schema: 1, props: empty }, /signs is not a list/],
    ["a sign without entries", { schema: 1, props: empty, signs: [{ ...sign, entries: [] }] }, /signs has a bad sign/],
    ["a sign without a place", { schema: 1, props: empty, signs: [{ ...sign, x: null }] }, /signs has a bad sign/],
  ])("goes on without a props file with %s", async (_name, body, message) => {
    const { fetcher } = server({ "data/props.json": () => new Response(JSON.stringify(body)) });
    const result = await downloadCampus({ props, fetcher });
    expect(result.props).toBeNull();
    expect(result.propsError?.message).toMatch(message);
    expect(result.pack.length).toBe(manifest.pack.bytes);
  });

  it("accepts a well-formed props file with a sign", async () => {
    const body = { schema: 1, props: empty, signs: [sign] };
    const { fetcher } = server({ "data/props.json": () => new Response(JSON.stringify(body)) });
    const result = await downloadCampus({ props, fetcher });
    expect(result.propsError).toBeNull();
    expect(result.props).toEqual(body);
  });

  it("does not ask for props that will not be drawn", async () => {
    const { fetcher, asked } = server();
    await downloadCampus({ fetcher });
    expect(asked).toEqual(["data/pack/manifest.json", "data/pack/world.pack.gz"]);
  });
});
