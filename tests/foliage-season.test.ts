/** Seasonal foliage on hand-built landmarks: the leaf kind, its tint function and the uniform that drives it. */
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { KIND } from "../src/render/facades/geometry.ts";
import {
  FOLIAGE_SEASON, foliageSeasonFor, LEAF_GLSL, LEAF_KIND, leafPaint, leafRoll, seasonalLeaf, WINTER_DROP, type Rgb,
} from "../src/render/facades/season.ts";
import { applyEnvironment } from "../src/render/weatherLight.ts";
import { Kit } from "../src/render/landmarks/kit.ts";
import { flatWorld } from "./helpers.ts";

const GREEN: Rgb = [0.13, 0.32, 0.07];
const rolls = (n: number): Rgb[] => Array.from({ length: n }, (_, i) => [0.08 + (i % 13) * 0.011, 0.2 + (i % 7) * 0.03, 0.04 + (i % 5) * 0.01]);

describe("KIND.leaf", () => {
  it("is a new surface kind, distinct from every other", () => {
    expect(KIND.leaf).toBe(8);
    const values = Object.values(KIND);
    expect(new Set(values).size).toBe(values.length);
  });

  it("lands in the aInfo kind slot of the merged geometry, with the plant character in the lit slot", () => {
    const kit = new Kit(flatWorld());
    kit.frame("leaf-test");
    kit.prism([[0, 0], [1, 0], [1, 1], [0, 1]], 0, 1, leafPaint("#3f6a34", LEAF_KIND.ivy, 0.2));
    const geometry = kit.out.geometry();
    const info = geometry.getAttribute("aInfo");
    const extra = geometry.getAttribute("aExtra");
    expect(info.count).toBeGreaterThan(0);
    for (let i = 0; i < info.count; i++) {
      expect(info.getZ(i)).toBe(KIND.leaf);
      expect(extra.getW(i)).toBe(LEAF_KIND.ivy);
    }
  });
});

describe("seasonalLeaf", () => {
  it("is exactly the built colour in summer, and never sheds", () => {
    for (const c of rolls(40)) {
      for (const character of Object.values(LEAF_KIND)) {
        const { color, drop } = seasonalLeaf(c, character, 0, 0, 0, 1);
        expect(color).toEqual([c[0], c[1], c[2]]);
        expect(drop).toBe(false);
      }
    }
  });

  it("turns deciduous leaves red, orange or yellow in autumn, and ivy mostly crimson", () => {
    const hues = new Set<string>();
    let crimson = 0;
    for (const c of rolls(200)) {
      const { color } = seasonalLeaf(c, LEAF_KIND.plant, 1, 0, 0, 0);
      expect(color[0]).toBeGreaterThan(color[1]);
      expect(color[0]).toBeGreaterThan(color[2]);
      hues.add((color[1] / color[0]).toFixed(1));
      const ivy = seasonalLeaf(c, LEAF_KIND.ivy, 1, 0, 0, 0).color;
      expect(ivy[0]).toBeGreaterThan(ivy[1] * 1.5);
      if (ivy[1] / ivy[0] < 0.5) crimson++;
    }
    expect(hues.size).toBeGreaterThanOrEqual(4);
    expect(crimson).toBeGreaterThan(150);
  });

  it("keeps the variation between leaves", () => {
    const colours = new Set(rolls(60).map((c) => seasonalLeaf(c, LEAF_KIND.plant, 1, 0, 0, 0).color.map((v) => v.toFixed(2)).join()));
    expect(colours.size).toBeGreaterThan(20);
  });

  it("leaves evergreens green in autumn and darkens them in winter", () => {
    const autumn = seasonalLeaf(GREEN, LEAF_KIND.evergreen, 1, 0, 0, 0);
    expect(autumn.color).toEqual([GREEN[0], GREEN[1], GREEN[2]]);
    const winter = seasonalLeaf(GREEN, LEAF_KIND.evergreen, 0, 1, 0, 0);
    expect(winter.color[1]).toBeGreaterThan(winter.color[0]);
    expect(winter.color[1]).toBeLessThan(GREEN[1]);
    expect(winter.drop).toBe(false);
  });

  it("makes winter growth bare brown, with no green left, and sheds about the stated share", () => {
    let dropped = 0;
    const sample = rolls(400);
    for (const c of sample) {
      const { color, drop } = seasonalLeaf(c, LEAF_KIND.plant, 0, 1, 0, 0);
      expect(color[1]).toBeLessThan(color[0] + 1e-9);
      expect(color[0]).toBeGreaterThan(color[2]);
      if (drop) dropped++;
    }
    expect(dropped / sample.length).toBeGreaterThan(WINTER_DROP - 0.2);
    expect(dropped / sample.length).toBeLessThan(WINTER_DROP + 0.2);
    // Ground cover under snow is never discarded, or the bed would open onto the terrain.
    expect(seasonalLeaf(GREEN, LEAF_KIND.groundCover, 0, 1, 0, 0).drop).toBe(false);
  });

  it("dusts upward faces with snow, and only where snow lies", () => {
    const flat = seasonalLeaf(GREEN, LEAF_KIND.evergreen, 0, 1, 1, 1).color;
    const side = seasonalLeaf(GREEN, LEAF_KIND.evergreen, 0, 1, 1, 0).color;
    expect(flat[0]).toBeGreaterThan(0.6);
    expect(side[0]).toBeLessThan(0.2);
    expect(seasonalLeaf(GREEN, LEAF_KIND.evergreen, 0, 1, 0, 1).color).toEqual(side);
    // A dusting in autumn is lighter than winter cover.
    const dust = seasonalLeaf(GREEN, LEAF_KIND.plant, 1, 0, 0.7, 1).color;
    const cover = seasonalLeaf(GREEN, LEAF_KIND.plant, 1, 0, 1, 1).color;
    expect(dust[2]).toBeLessThanOrEqual(cover[2]);
  });

  it("rolls steadily from a colour", () => {
    expect(leafRoll(GREEN)).toBe(leafRoll([...GREEN] as unknown as Rgb));
    expect(leafRoll(GREEN)).toBeGreaterThanOrEqual(0);
    expect(leafRoll(GREEN)).toBeLessThan(1);
  });

  it("is written out the same way in the shader", () => {
    expect(LEAF_GLSL).toContain("fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453)");
    expect(LEAF_GLSL).toContain(`roll < ${WINTER_DROP.toFixed(2)}`);
    expect(LEAF_GLSL).toContain("0.3, 0.025, 0.03");
  });
});

describe("leafPaint", () => {
  it("changes the summer colour by a few per cent at most, and by roll", () => {
    const base = new THREE.Color("#3f6a34");
    for (const roll of [0, 0.3, 0.9]) {
      const paint = leafPaint("#3f6a34", LEAF_KIND.plant, roll);
      const c = new THREE.Color(paint.color);
      expect(paint.kind).toBe(KIND.leaf);
      expect(paint.lit).toBe(LEAF_KIND.plant);
      for (const k of ["r", "g", "b"] as const) expect(Math.abs(c[k] / base[k] - 1)).toBeLessThan(0.08);
    }
    expect(leafPaint("#3f6a34", 0, 0.1).color).not.toBe(leafPaint("#3f6a34", 0, 0.6).color);
  });
});

describe("the season uniform", () => {
  const renderer = { toneMapping: THREE.NoToneMapping, toneMappingExposure: 1 } as THREE.WebGLRenderer;

  it("maps each season and snow cover", () => {
    expect(foliageSeasonFor("summer", 0)).toEqual([0, 0, 0]);
    expect(foliageSeasonFor("autumn", 0)).toEqual([1, 0, 0]);
    expect(foliageSeasonFor("winter", 1)).toEqual([0, 1, 1]);
  });

  it("follows the environment the way the trees do", () => {
    const set = (season: "winter" | "autumn" | "summer", weather: "clear" | "snow"): number[] => {
      applyEnvironment(new THREE.Scene(), renderer, { time: "day", weather, season });
      return [...FOLIAGE_SEASON.value];
    };
    expect(set("summer", "clear")).toEqual([0, 0, 0]);
    expect(set("autumn", "clear")).toEqual([1, 0, 0]);
    expect(set("winter", "clear")).toEqual([0, 1, 1]);
    // Snow weather outside winter lays a dusting on the leaves too.
    expect(set("autumn", "snow")[2]).toBeGreaterThan(0);
    set("summer", "clear");
  });
});
