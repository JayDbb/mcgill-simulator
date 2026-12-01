import { readFileSync } from "node:fs";
import { openPack } from "../src/pack/openPack.ts";
import type { Manifest } from "../src/pack/schema.ts";
import type { Building, WorldData } from "../src/world/types.ts";

export const readManifest = (): Manifest =>
  JSON.parse(readFileSync("public/data/pack/manifest.json", "utf8")) as Manifest;
export const readPackBytes = (): Uint8Array => new Uint8Array(readFileSync("public/data/pack/world.pack.gz"));
export const loadRealWorld = (): Promise<WorldData> => openPack(readPackBytes(), readManifest());

export function box(id: string, minX: number, minZ: number, maxX: number, maxZ: number, height = 10): Building {
  return {
    id, height, heightSource: "default", solid: true,
    rings: [Float32Array.of(minX, minZ, maxX, minZ, maxX, maxZ, minX, maxZ)],
  };
}

export function flatWorld(buildings: Building[] = [], heightAt: (x: number, z: number) => number = () => 0): WorldData {
  const cellSize = 5;
  const cols = 41;
  const heights = new Float32Array(cols * cols);
  for (let r = 0; r < cols; r++) {
    for (let c = 0; c < cols; c++) heights[r * cols + c] = heightAt(-100 + c * cellSize, -100 + r * cellSize);
  }
  return {
    origin: { lat: 0, lon: 0 },
    bounds: { minX: -100, minZ: -100, maxX: 100, maxZ: 100 },
    terrain: { minX: -100, minZ: -100, cellSize, cols, rows: cols, heights, synthetic: true },
    buildings, ways: [], areas: [],
  };
}
