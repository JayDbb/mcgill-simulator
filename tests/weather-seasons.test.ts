/** FEAT-204: weather presets, mapped water, stars and clouds, trees, seasons and grass. */
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { createBike } from "../src/player/bike.ts";
import { createPlayer } from "../src/player/controller.ts";
import { grassTreadUniform } from "../src/player/tread.ts";
import { BASE_PREFERENCES, DUSTING, environmentFor, environmentOf } from "../src/render/environment.ts";
import { bareGround, CAPACITY, clumpGeometry } from "../src/render/layers/grass.ts";
import { CLUMP_STRIDE, GRASS, GrassField } from "../src/render/layers/grass/field.ts";
import { TREAD, TreadTrail } from "../src/render/layers/grass/trail.ts";
import { TEXTURES, withoutSnow, SNOW_SPECKS } from "../src/render/layers/ground/textures.ts";
import { backdrop, BACKDROP_PALETTES } from "../src/render/layers/skyBackdrop.ts";
import { WATER, WATER_FEATURES, waterMeshes } from "../src/render/layers/water.ts";
import { rainSeeds } from "../src/render/layers/rain.ts";
import { LIGHTING } from "../src/render/lighting.ts";
import { createLook } from "../src/render/look.ts";
import type { LookContext } from "../src/render/layer.ts";
import { TREE_KINDS } from "../src/render/props/schema.ts";
import { LEAVES, treeGeometry } from "../src/render/props/trees.ts";
import { PALETTE } from "../src/render/tokens.ts";
import { applyEnvironment, weatherLighting } from "../src/render/weatherLight.ts";
import type { HudPreferences, Season, TimePreset, WeatherPreset } from "../src/ui/hud.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import type { Area, WorldData } from "../src/world/types.ts";
import { buildWater, classify } from "../tools/pipeline/water/build.ts";
import { WATER_PATHS } from "../tools/pipeline/water/paths.ts";
import { flatWorld, loadRealWorld } from "./helpers.ts";

const WEATHERS: WeatherPreset[] = ["clear", "overcast", "rain", "snow"];
const TIMES: TimePreset[] = ["day", "dusk", "night"];
const SEASONS: Season[] = ["winter", "autumn", "summer"];

let world: WorldData;
beforeAll(async () => {
  world = await loadRealWorld();
});

describe("FEAT-204.1 weather presets", () => {
  it("keeps snowy winter dusk as the unchanged base light", () => {
    expect(BASE_PREFERENCES).toEqual({ time: "dusk", weather: "snow", season: "winter" });
    expect(weatherLighting(environmentFor(BASE_PREFERENCES))).toEqual(LIGHTING.dusk);
  });

  it("is deterministic: the same choices give the same object and light", () => {
    for (const weather of WEATHERS) {
      const prefs: HudPreferences = { time: "day", weather, season: "autumn" };
      expect(environmentFor({ ...prefs })).toBe(environmentFor(prefs));
      expect(weatherLighting(environmentFor(prefs))).toEqual(weatherLighting(environmentFor(prefs)));
    }
  });

  it("changes sky, sun, haze, precipitation or cloud between all four, at every time", () => {
    for (const time of TIMES) {
      const looks = WEATHERS.map((weather) => {
        const environment = environmentFor({ time, weather, season: "winter" });
        const light = weatherLighting(environment);
        return JSON.stringify([light.sky, light.sunIntensity, light.fogFar, environment.precipitation, environment.overcast, environment.cloudCut]);
      });
      expect(new Set(looks).size).toBe(4);
      const sun = (weather: WeatherPreset): number =>
        weatherLighting(environmentFor({ time, weather, season: "winter" })).sunIntensity;
      expect(sun("clear")).toBeGreaterThan(sun("snow"));
      expect(sun("snow")).toBeGreaterThan(sun("overcast"));
      expect(sun("overcast")).toBeGreaterThan(sun("rain"));
    }
  });

  it("lights clear dusk differently enough to show on the snow", () => {
    const light = weatherLighting(environmentFor({ ...BASE_PREFERENCES, weather: "clear" }));
    expect(light.sunColor).not.toBe(LIGHTING.dusk.sunColor);
    expect(light.sunIntensity).toBeGreaterThanOrEqual(LIGHTING.dusk.sunIntensity * 1.8);
  });

  it("matches the ground to season and weather", () => {
    const ground = (weather: WeatherPreset, season: Season): number[] => {
      const e = environmentFor({ time: "day", weather, season });
      return [e.snowCover, e.wet, Number(e.grass)];
    };
    for (const weather of WEATHERS) expect(ground(weather, "winter")[0]).toBe(1);
    for (const season of ["autumn", "summer"] as const) {
      expect(ground("clear", season)).toEqual([0, 0, 1]);
      expect(ground("overcast", season)).toEqual([0, 0, 1]);
      expect(ground("rain", season)).toEqual([0, 1, 1]);
      expect(ground("snow", season)).toEqual([DUSTING, 0, 0]);
    }
    expect(ground("rain", "winter")).toEqual([1, 1, 0]);
  });

  it("records the choice on the scene, and follows a later time change", () => {
    const scene = new THREE.Scene();
    const renderer = { toneMapping: THREE.NoToneMapping, toneMappingExposure: 1 } as THREE.WebGLRenderer;
    applyEnvironment(scene, renderer, { time: "night", weather: "rain", season: "summer" });
    expect(environmentOf(scene)).toBe(environmentFor({ time: "night", weather: "rain", season: "summer" }));
    expect((scene.fog as THREE.Fog).far).toBeLessThan(LIGHTING.night.fogFar);
    scene.userData.timePreset = "day";
    expect(environmentOf(scene).time).toBe("day");
  });

  it("lays rain with a fixed sequence", () => {
    expect(rainSeeds()).toEqual(rainSeeds());
  });

  it("keeps paths lighter than the ground beside them without snow", () => {
    const luminance = (texture: THREE.DataTexture): number => {
      const data = texture.image.data as Uint8Array;
      const linear = (v: number): number => new THREE.Color(v / 255, 0, 0).convertSRGBToLinear().r;
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) {
        sum += 0.2126 * linear(data[i]!) + 0.7152 * linear(data[i + 1]!) + 0.0722 * linear(data[i + 2]!);
      }
      return sum / (data.length / 4);
    };
    for (const path of ["concrete", "pavers"] as const) {
      for (const ground of ["lawn", "leaves", "soil"] as const) {
        // Rain darkens both by the same share, so the ratio holds when wet.
        expect(luminance(withoutSnow(TEXTURES[path]())) / luminance(TEXTURES[ground]()), `${path} on ${ground}`)
          .toBeGreaterThan(1.5);
      }
    }
  });

  it("paints every snow speck out of the walking textures", () => {
    const specks = new Set(Object.keys(SNOW_SPECKS).map((hex) => Number.parseInt(hex.slice(1), 16)));
    for (const name of ["concrete", "pavers", "asphalt", "wood", "stone"] as const) {
      const data = withoutSnow(TEXTURES[name]()).image.data as Uint8Array;
      for (let i = 0; i < data.length; i += 4) {
        expect(specks.has((data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!)).toBe(false);
      }
    }
  });
});

describe("FEAT-204.2 water only where OSM maps it", () => {
  it("commits exactly what the offline build makes from the extract", () => {
    expect(readFileSync(WATER_PATHS.output, "utf8")).toBe(buildWater().json);
  });

  it("holds the two outdoor fountains and stream segments, each with its OSM id", () => {
    const fountains = WATER_FEATURES.filter((f) => f.kind === "fountain");
    expect(fountains.map((f) => f.id)).toEqual(["way/143868597", "way/1409644667"]);
    expect(fountains[0]!.name).toBe("Three Bares");
    expect(WATER_FEATURES.every((f) => /^way\/\d+$/.test(f.id) && ["fountain", "stream"].includes(f.kind))).toBe(true);
  });

  it("leaves out indoor fountains, culverts, pools and unmapped shapes", () => {
    const line = [{ lat: 45.5, lon: -73.58 }, { lat: 45.501, lon: -73.58 }];
    const dropped = (tags: Record<string, string>): boolean =>
      "dropped" in classify({ type: "way", id: 1, tags, geometry: line });
    expect(dropped({ amenity: "fountain", indoor: "area", level: "-2" })).toBe(true);
    expect(dropped({ waterway: "stream", tunnel: "culvert" })).toBe(true);
    expect(dropped({ leisure: "swimming_pool" })).toBe(true);
    expect(dropped({ amenity: "fountain" })).toBe(true);
    expect(dropped({ waterway: "stream" })).toBe(false);
  });

  it("holds basin water level above all the ground under it", () => {
    const fountain = WATER_FEATURES[WATER_FEATURES.findIndex((f) => f.name === "Three Bares")]!;
    const { water, rim } = waterMeshes(world.terrain, [fountain]);
    const heights = water.positions.filter((_, i) => i % 3 === 1);
    expect(new Set(heights).size).toBe(1);
    for (let i = 0; i < fountain.points.length; i += 2) {
      expect(heights[0]!).toBeGreaterThanOrEqual(sampleTerrain(world.terrain, fountain.points[i]!, fountain.points[i + 1]!) + WATER.level - 1e-9);
    }
    expect(rim.triangles).toBeGreaterThan(0);
  });

  it("draws nothing where nothing is mapped", () => {
    const meshes = waterMeshes(world.terrain, []);
    expect(meshes.water.triangles + meshes.rim.triangles).toBe(0);
  });
});

describe("FEAT-204.3 stars and clouds per time of day", () => {
  it("shows no stars by day or under cover, some at dusk and most at night", () => {
    const stars = (time: TimePreset, weather: WeatherPreset): number => environmentFor({ time, weather, season: "winter" }).stars;
    for (const weather of WEATHERS) expect(stars("day", weather)).toBe(0);
    for (const time of TIMES) {
      expect(stars(time, "overcast")).toBe(0);
      expect(stars(time, "rain")).toBe(0);
    }
    expect(stars("night", "clear")).toBeGreaterThan(stars("dusk", "clear"));
    expect(stars("dusk", "clear")).toBeGreaterThan(0);
  });
});

/** The set of vertex colours, as hex. */
const colours = (geometry: THREE.BufferGeometry): Set<string> => {
  const attribute = geometry.getAttribute("color");
  const colour = new THREE.Color();
  return new Set(Array.from({ length: attribute.count }, (_, i) =>
    `#${colour.setRGB(attribute.getX(i), attribute.getY(i), attribute.getZ(i)).getHexString()}`));
};

describe("FEAT-204.4 and .5 tree archetypes and seasonal variants", () => {
  it("has maple, elm, oak and a conifer, all planted on campus", () => {
    expect([...TREE_KINDS].sort()).toEqual(["elm", "maple", "oak", "spruce"]);
    const file = JSON.parse(readFileSync("public/data/props.json", "utf8")) as { props: { tree: number[][] } };
    for (let kind = 0; kind < TREE_KINDS.length; kind++) {
      expect(file.props.tree.filter((row) => row[3] === kind).length).toBeGreaterThan(100);
    }
  });

  it("builds every kind, season and detail from its seed alone", () => {
    for (const kind of TREE_KINDS) {
      for (const season of SEASONS) {
        for (const detail of ["near", "far"] as const) {
          const positions = (seed: number): number[] => Array.from(treeGeometry(kind, seed, detail, season).getAttribute("position").array);
          expect(positions(5)).toEqual(positions(5));
          expect(positions(5)).not.toEqual(positions(6));
        }
        const count = (detail: "near" | "far"): number => treeGeometry(kind, 5, detail, season).getAttribute("position").count / 3;
        expect(count("near")).toBeLessThan(2500);
        expect(count("far")).toBeLessThan(count("near") / 3);
      }
    }
  });

  it("is bare and snowy in winter, leafed in summer and autumn colours in autumn", () => {
    const hex = (value: string): string => `#${new THREE.Color(value).getHexString()}`;
    for (const kind of ["maple", "elm", "oak"] as const) {
      const winter = colours(treeGeometry(kind, 9, "near", "winter"));
      const all = [...LEAVES.summer[kind], ...LEAVES.autumn[kind]].map(hex);
      expect(all.some((c) => winter.has(c))).toBe(false);
      expect(winter.has(hex(PALETTE.snowLight))).toBe(true);
      for (const season of ["summer", "autumn"] as const) {
        const worn = colours(treeGeometry(kind, 9, "near", season));
        expect(LEAVES[season][kind].map(hex).every((c) => worn.has(c))).toBe(true);
        expect(worn.has(hex(PALETTE.snowLight))).toBe(false);
      }
    }
    expect(colours(treeGeometry("spruce", 9, "near", "winter")).has(hex(PALETTE.snowLight))).toBe(true);
    expect(colours(treeGeometry("spruce", 9, "near", "summer")).has(hex(PALETTE.snowLight))).toBe(false);
  });

  it("keeps the winter shape when no season is named", () => {
    expect(treeGeometry("maple", 101, "near").getAttribute("position").array)
      .toEqual(treeGeometry("maple", 101, "near", "winter").getAttribute("position").array);
  });

  it("recolours the same mountain for the seasons", () => {
    const input = { rect: { minX: -100, minZ: -100, maxX: 100, maxZ: 100 }, edgeHeight: () => 0 };
    const winter = backdrop(input);
    for (const season of ["autumn", "summer"] as const) {
      const other = backdrop(input, BACKDROP_PALETTES[season]);
      expect(other.positions).toEqual(winter.positions);
      expect(other.colors).not.toEqual(winter.colors);
    }
  });
});

describe("FEAT-204.6 grass", () => {
  const square: Area = { id: "a", kind: "green", rings: [Float32Array.from([-60, -60, 60, -60, 60, 60, -60, 60])] };
  const everywhere = (areas: Area[] = [square]): GrassField => new GrassField(areas, (x) => x > 10 && x < 14);
  const clumps = (field: GrassField, band: "near" | "far", x: number, z: number): number[][] => {
    const target = new Float32Array(CAPACITY[band] * CLUMP_STRIDE);
    const count = field.gather(band, x, z, target);
    return Array.from({ length: count }, (_, i) => Array.from(target.subarray(i * CLUMP_STRIDE, (i + 1) * CLUMP_STRIDE)));
  };

  it("pins clumps to the world, only on lawns and off occupied ground", () => {
    const all = clumps(everywhere(), "near", 0, 0);
    expect(all.length).toBeGreaterThan(5000);
    expect(clumps(everywhere(), "near", 0, 0)).toEqual(all);
    expect(all.every(([x, z]) => Math.abs(x!) <= 60 && Math.abs(z!) <= 60 && !(x! > 10 && x! < 14))).toBe(true);
    // Seen from elsewhere, a spot has the same grass.
    const moved = new Set(clumps(everywhere(), "near", 6, 3).map((c) => c.join()));
    const shared = all.filter(([x, z]) => Math.hypot(x!, z!) < 15);
    expect(shared.every((c) => moved.has(c.join()))).toBe(true);
    expect(clumps(everywhere([]), "near", 0, 0)).toEqual([]);
  });

  it("covers a near disc and a sparser far ring that overlap for the transition", () => {
    const near = clumps(everywhere(), "near", 0, 0).map(([x, z]) => Math.hypot(x!, z!));
    const far = clumps(everywhere(), "far", 0, 0).map(([x, z]) => Math.hypot(x!, z!));
    expect(Math.max(...near)).toBeGreaterThanOrEqual(GRASS.near.until);
    expect(Math.min(...far)).toBeGreaterThanOrEqual(GRASS.far.from - GRASS.regather);
    expect(GRASS.far.from).toBeLessThan(GRASS.near.until);
    const density = (list: number[], from: number, to: number): number =>
      list.filter((d) => d >= from && d < to).length / (Math.PI * (to * to - from * from));
    expect(density(near, 0, 15)).toBeGreaterThan(4 * density(far, 40, 55));
    expect(clumpGeometry("near").getAttribute("position").count).toBe(15);
    expect(clumpGeometry("far").getAttribute("position").count).toBe(9);
  });

  it("fits the buffers all over the real campus and stays off every path", () => {
    const bare = bareGround(world);
    const field = new GrassField(world.areas, bare);
    let most = 0;
    for (let x = world.bounds.minX; x < world.bounds.maxX; x += 60) {
      for (let z = world.bounds.minZ; z < world.bounds.maxZ; z += 60) {
        for (const band of ["near", "far"] as const) {
          const found = clumps(field, band, x, z);
          most = Math.max(most, found.length / CAPACITY[band]);
          expect(found.every(([cx, cz]) => !bare(cx!, cz!))).toBe(true);
        }
      }
    }
    expect(most).toBeGreaterThan(0.3);
    expect(most).toBeLessThan(1);
  }, 60_000);
});

describe("FEAT-204.6 tread hook", () => {
  const pressed = (trail: TreadTrail): number => trail.data.filter((_, i) => i % 4 === 2).filter((v) => v > 0).length;

  it("takes the player's samples as packed, and ignores empty ones", () => {
    const collision = new FootprintCollision(flatWorld());
    const walking = { ...createPlayer(collision, 3, 4), anim: "walk" as const };
    const trail = new TreadTrail();
    trail.add(grassTreadUniform(walking, null));
    trail.step(0.016);
    expect(trail.size).toBe(1);
    expect([trail.data[0], trail.data[1]]).toEqual([3, 4]);
    const bike = { ...createBike(collision, 20, 0, 0), speed: 4 };
    trail.add(grassTreadUniform({ ...walking, mounted: true }, bike));
    trail.step(0.016);
    expect(trail.size).toBe(3);
    trail.add(new Float32Array(12));
    trail.add(Float32Array.from([Number.NaN, 0, 1]));
    expect(trail.size).toBe(3);
  });

  it("leaves a track that springs back", () => {
    const trail = new TreadTrail();
    for (let i = 0; i < 100; i++) {
      trail.add([i * 0.1, 0, 1]);
      trail.step(1 / 60);
    }
    expect(trail.size).toBeGreaterThan(15);
    const fresh = pressed(trail);
    trail.step(TREAD.hold);
    expect(pressed(trail)).toBe(fresh);
    trail.step(TREAD.recover);
    expect(trail.size).toBe(0);
    expect(trail.data.every((v) => v === 0)).toBe(true);
  });

  it("never holds more stamps than the shader reads", () => {
    const trail = new TreadTrail();
    for (let i = 0; i < 200; i++) trail.add([i, 0, 0.6]);
    trail.step(0);
    expect(trail.size).toBe(TREAD.stamps);
    expect(trail.data.length).toBe(TREAD.stamps * 4);
  });

  it("reaches layers through Look.setTreadSamples", () => {
    const seen: Float32Array[] = [];
    const look = createLook({} as LookContext, [() => ({ setTreadSamples: (s) => seen.push(s) }), () => ({})]);
    const samples = Float32Array.from([1, 2, 1]);
    look.setTreadSamples(samples);
    expect(seen).toEqual([samples]);
  });
});
