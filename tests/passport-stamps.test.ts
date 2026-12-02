import { describe, expect, it } from "vitest";
import { stampMotif, stampSvg } from "../src/ui/passport/stamps.ts";

describe("stampMotif", () => {
  it("picks motifs from place names and kinds", () => {
    expect(stampMotif("Lower Field", "area", false)).toBe("tree");
    expect(stampMotif("Roddick Gates", "building", false)).toBe("gate");
    expect(stampMotif("Redpath Museum", "building", false)).toBe("dome");
    expect(stampMotif("Arts Building", "building", false)).toBe("dome");
    expect(stampMotif("Redpath Hall", "building", false)).toBe("hall");
    expect(stampMotif("Leacock Building", "building", true)).toBe("hall");
    expect(stampMotif("Leacock Building", "building", false)).toBe("building");
  });
});

describe("stampSvg", () => {
  it("returns inline SVG with visited and pending ink", () => {
    const visited = stampSvg("hall", true);
    const pending = stampSvg("tree", false);
    expect(visited).toContain("<svg");
    expect(visited).toContain("#821e32");
    expect(pending).toContain("rgb(48 56 62 / 45%)");
    expect(pending).not.toContain("#821e32");
  });
});
