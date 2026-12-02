/**
 * ART-117: nights stay readable in every season and weather, and dusk stays as authored.
 * The pixel numbers (ground and avatar luma at three poses) come from `tools/night-luma.ts` in
 * headless Chrome; `tests/golden/night-luma.json` holds the last run and `tools/night-targets.ts`
 * the targets. This file checks the light itself, on the CPU: how much light reaches an upward
 * facing floor (hemisphere sky plus the moon) in each combination, which is what lifts shadowed
 * ground off black.
 */
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { environmentFor } from "../src/render/environment.ts";
import { LIGHTING } from "../src/render/lighting.ts";
import { weatherLighting } from "../src/render/weatherLight.ts";
import type { Season, TimePreset, WeatherPreset } from "../src/ui/hud.ts";
import { NIGHT_TARGETS, violations, type LumaRow } from "../tools/night-targets.ts";

const SEASONS: Season[] = ["winter", "autumn", "summer"];
const WEATHERS: WeatherPreset[] = ["clear", "overcast", "rain", "snow"];
const luma = (c: THREE.Color): number => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** Linear luma of the light on a floor facing up, plus the share the bounce gives a vertical face. */
function floorLight(time: TimePreset, weather: WeatherPreset, season: Season): { floor: number; face: number } {
  const l = weatherLighting(environmentFor({ time, weather, season }));
  const sky = new THREE.Color(l.hemisphereSky).multiplyScalar(l.hemisphereIntensity);
  const moon = new THREE.Color(l.sunColor).multiplyScalar(l.sunIntensity * (l.sunDirection[1] / Math.hypot(...l.sunDirection)));
  const face = new THREE.Color(l.hemisphereSky).lerp(new THREE.Color(l.hemisphereGround), 0.5).multiplyScalar(l.hemisphereIntensity);
  return { floor: luma(sky) + luma(moon), face: luma(face) };
}

describe("night light floor", () => {
  for (const season of SEASONS) for (const weather of WEATHERS) {
    it(`${season} ${weather}: ground and standing figures get enough light`, () => {
      const { floor, face } = floorLight("night", weather, season);
      expect(floor).toBeGreaterThanOrEqual(NIGHT_TARGETS.minFloorLight);
      expect(face).toBeGreaterThanOrEqual(NIGHT_TARGETS.minFaceLight);
    });
  }

  it("keeps night darker than dusk in every combination", () => {
    for (const season of SEASONS) for (const weather of WEATHERS)
      expect(floorLight("night", weather, season).floor).toBeLessThan(floorLight("dusk", weather, season).floor);
  });

  it("gives snow a cold bounce at night and bare ground a dimmer one", () => {
    const snow = weatherLighting(environmentFor({ time: "night", weather: "clear", season: "winter" }));
    const bare = weatherLighting(environmentFor({ time: "night", weather: "clear", season: "summer" }));
    expect(luma(new THREE.Color(snow.hemisphereGround))).toBeGreaterThan(luma(new THREE.Color(bare.hemisphereGround)));
    expect(new THREE.Color(snow.hemisphereGround).b).toBeGreaterThan(new THREE.Color(snow.hemisphereGround).r);
  });
});

describe("measured pixels at night (tools/night-luma.ts, headless Chrome)", () => {
  const rows = JSON.parse(readFileSync("tests/golden/night-luma.json", "utf8")) as LumaRow[];
  it("covers every season, weather and pose", () => {
    expect(rows).toHaveLength(SEASONS.length * WEATHERS.length * 3);
    expect(new Set(rows.map((r) => r.time))).toEqual(new Set(["night"]));
  });
  it("meets the ground and avatar targets everywhere", () => {
    expect(rows.flatMap(violations)).toEqual([]);
  });
});

describe("dusk is unchanged", () => {
  it("winter dusk with light snow is the dusk preset untouched", () => {
    const l = weatherLighting(environmentFor({ time: "dusk", weather: "snow", season: "winter" }));
    expect(l).toEqual(LIGHTING.dusk);
  });

  it("pins the dusk preset values", () => {
    const d = LIGHTING.dusk;
    expect([d.hemisphereSky, d.hemisphereGround, d.hemisphereIntensity, d.sunColor, d.sunIntensity]).toEqual([
      "#9fb2e6", "#4a4f66", 1.5, "#aab8f0", 0.9,
    ]);
    expect(d.exposure).toBe(1.05);
  });

  it("leaves the dusk bounce of every season as it was", () => {
    for (const season of SEASONS) for (const weather of WEATHERS) {
      const l = weatherLighting(environmentFor({ time: "dusk", weather, season }));
      expect(l.hemisphereGround).toBe(season === "winter" || weather === "snow" ? LIGHTING.dusk.hemisphereGround : "#51473c");
    }
  });
});
