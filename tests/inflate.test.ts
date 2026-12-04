import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { gunzipSync } from "../src/pack/inflate.ts";

describe("gunzipSync fallback", () => {
  it("matches zlib on text, random bytes, empty input and the real world pack", () => {
    const text = new TextEncoder().encode("mcgill ".repeat(5000) + "tail");
    const noise = Uint8Array.from({ length: 70000 }, (_, i) => (i * 2654435761 + (i >> 3)) & 255);
    const world = readFileSync("public/data/pack/world.pack.gz");
    for (const bytes of [text, noise, new Uint8Array(0)]) {
      expect(Buffer.from(gunzipSync(gzipSync(bytes)))).toEqual(Buffer.from(bytes));
      expect(Buffer.from(gunzipSync(gzipSync(bytes, { level: 0 })))).toEqual(Buffer.from(bytes));
    }
    expect(Buffer.from(gunzipSync(new Uint8Array(world)))).toEqual(Buffer.from(nodeInflate(world)));
  });
});

import { gunzipSync as nodeGunzip } from "node:zlib";
function nodeInflate(b: Buffer): Buffer {
  return nodeGunzip(b);
}
