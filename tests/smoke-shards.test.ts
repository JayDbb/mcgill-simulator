import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseShard, sectionsOf, SMOKE_SECTIONS } from "../tools/smoke-shards.ts";

const all = SMOKE_SECTIONS.map((s) => s.name);
const listed = (shard: string | undefined): string[] => {
  const env = { ...process.env, SMOKE_LIST: "1", SMOKE_SHARD: shard ?? "" };
  const out = execFileSync("node", ["tools/smoke.ts"], { env, encoding: "utf8" }).trim();
  return out === "" ? [] : out.split(" ");
};

describe("smoke shards", () => {
  it("run the whole suite when no shard is named", () => {
    expect(sectionsOf(undefined)).toEqual(all);
    expect(sectionsOf("")).toEqual(all);
    expect(sectionsOf("1/1")).toEqual(all);
  });

  it("cover every section exactly once, for any number of shards", () => {
    for (let count = 1; count <= 8; count++) {
      const union = Array.from({ length: count }, (_, i) => sectionsOf(`${i + 1}/${count}`)).flat();
      expect([...union].sort()).toEqual([...all].sort());
    }
  });

  it("keep the full-run order inside a shard and give each of three shards some work", () => {
    for (const mine of [1, 2, 3].map((i) => sectionsOf(`${i}/3`))) {
      expect(mine).toEqual(all.filter((n) => mine.includes(n)));
      expect(mine.length).toBeGreaterThan(0);
    }
  });

  it("reject a malformed shard", () => {
    for (const bad of ["0/3", "4/3", "1/0", "x", "1-3", "2/"]) expect(() => parseShard(bad)).toThrow(/SMOKE_SHARD/);
  });

  it("name exactly the sections tools/smoke.ts defines", () => {
    const source = readFileSync("tools/smoke.ts", "utf8");
    const defined = [...source.matchAll(/^ {2}(\w+): (?:async )?\(\) => /gm)].map((m) => m[1]);
    expect(defined).toEqual(all);
  });

  it("list from the smoke script itself: the union of three shards is the full suite", () => {
    expect(listed(undefined)).toEqual(all);
    const union = [1, 2, 3].flatMap((i) => listed(`${i}/3`));
    expect([...union].sort()).toEqual([...all].sort());
    // Four node processes start here, which takes longer than the default 5 s when the machine is busy.
  }, 120_000);
});
