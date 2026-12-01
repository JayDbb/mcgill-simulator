/** FEAT-102.7: barriers travel in the world pack without breaking packs that have none. */
import { describe, expect, it } from "vitest";
import { decodeWorld, encodeWorld } from "../src/pack/worldPack.ts";
import { validateWorld } from "../src/pack/validate.ts";
import type { Barrier } from "../src/world/types.ts";
import { loadRealWorld, readManifest, flatWorld } from "./helpers.ts";

const fence: Barrier = { id: "way/1#0", kind: "fence", height: 1.5, heightSource: "default", points: Float32Array.of(0, 0, 10, 0, 10, 5) };

describe("barriers in the pack", () => {
  it("round-trips, keeping order, kinds and points", () => {
    const world = { ...flatWorld(), barriers: [fence, { ...fence, id: "way/2#0", kind: "wall" as const, height: 2, heightSource: "tag" as const, points: Float32Array.of(1, 1, 2, 2) }] };
    const back = decodeWorld(encodeWorld(world));
    expect(back.barriers).toEqual(world.barriers);
  });

  it("decodes a pack made without them as a world with no barriers", () => {
    expect(decodeWorld(encodeWorld(flatWorld())).barriers ?? []).toEqual([]);
  });

  it("is checked: bad kind, short line and duplicate ids are errors", async () => {
    const world = await loadRealWorld();
    const manifest = readManifest();
    expect(validateWorld(world, manifest)).toEqual([]);
    const bad = (barrier: Barrier) => validateWorld({ ...world, barriers: [...(world.barriers ?? []), barrier] }, manifest).join("\n");
    expect(bad({ ...fence, kind: "moat" as never })).toContain("unknown barrier kind");
    expect(bad({ ...fence, points: Float32Array.of(0, 0) })).toContain("invalid polyline");
    expect(bad({ ...fence, height: 0 })).toContain("implausible height");
    const first = world.barriers![0]!;
    expect(bad({ ...fence, id: first.id })).toContain("duplicate id");
  });

  it("the committed pack carries barriers, and the manifest counts them", async () => {
    const world = await loadRealWorld();
    expect(world.barriers!.length).toBeGreaterThan(100);
    expect(readManifest().counts.barriers).toBe(world.barriers!.length);
    const kinds = new Set(world.barriers!.map((b) => b.kind));
    expect([...kinds].sort()).toEqual(["fence", "railing", "retaining", "wall"]);
    // The long retaining wall at the Lower Field is there, in runs.
    expect(world.barriers!.some((b) => b.id.startsWith("way/143856746#"))).toBe(true);
  });
});
