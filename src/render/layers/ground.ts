/**
 * ART-105 and ART-104: tiled snow ground in place of the stretched texture, with street, walkway,
 * paint, curb, stair and steep-face meshes that sit on the terrain triangles. Season and weather
 * (FEAT-204) swap the textures and wet the surfaces; no mesh is added or rebuilt for them.
 *
 * It is built whole (the `ground` layer) or ring by ring (PERF-506, `createGround`): the same steps with
 * a share of the ways each time, and the same materials, so a later ring adds meshes and no shader.
 */
import * as THREE from "three";
import { environmentOf, type Environment } from "../environment.ts";
import { span } from "../../core/perf.ts";
import { sliced, yieldToEventLoop } from "../../core/slice.ts";
import type { AsyncLayerFactory, Layer, LookContext } from "../layer.ts";
import { detailSteps, edgeContext, surfaceSteps, type Region } from "./ground/build.ts";
import type { EdgeContext } from "./ground/edges.ts";
import type { MeshBuilder } from "./ground/mesh.ts";
import { createLawnMask, terrainMaterialSteps, type LawnMask, type MaskRegion, type TerrainMaterial } from "./ground/terrainMaterial.ts";
import { TEXTURES, withoutSnow } from "./ground/textures.ts";
import type { Ribbon } from "./ground/ways.ts";
import { wettable, type WetUniforms } from "./ground/wet.ts";
import { warmMesh } from "../progressive/warm.ts";

/** What one pass of the ground makes; a missing field means all of it. */
export interface GroundPart {
  /** The polygons of the surfaces, by a point in them. */
  region?: Region;
  /** The ways of the details (paint, curbs, stairs). */
  ribbon?: (ribbon: Ribbon) => boolean;
  /** The stone faces and their coping: once, with the first pass. */
  walls?: boolean;
  /** Added to the names of the meshes, so that a ring's meshes can be told apart. */
  suffix?: string;
  /** The meshes start hidden (a ring that is not shown until it has been split into cells and let go). */
  hidden?: boolean;
}

export interface GroundBuilder {
  layer: Layer;
  /** The texture swaps, the terrain's mask painted for `region` (all of it with none) and the terrain's material. */
  start(region?: MaskRegion): Promise<void>;
  /** Paints more of the mask and marks it for upload. */
  paintMask(region: MaskRegion): Promise<void>;
  /** Makes one pass: its meshes are in the scene when it returns. */
  build(part?: GroundPart): Promise<THREE.Mesh[]>;
  /** Makes every material at once, so that no pass makes a shader the others did not. */
  reserveMaterials(): void;
  /** The lookups the passes share (made by `start`); the snowbanks use them too. */
  edges(): EdgeContext;
}

/** The names of the meshes the ground makes, with the layer of each in depth. */
/** Wet ploughed asphalt gives back the blue hour's sky: a faint cold light of its own, so streets are not black holes. */
const ROAD_SKY_GLOW = "#0f1630";
const SURFACES = ["asphalt", "concrete", "pavers", "wood"] as const;

export function createGround({ renderer, scene, world }: LookContext): GroundBuilder {
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const cached = new Map<keyof typeof TEXTURES, THREE.DataTexture>();
  const texture = (name: keyof typeof TEXTURES): THREE.DataTexture => {
    let found = cached.get(name);
    if (!found) {
      cached.set(name, (found = TEXTURES[name]()));
      found.anisotropy = anisotropy;
    }
    return found;
  };

  const wetness: WetUniforms = { uWet: { value: 0 }, uSheen: { value: new THREE.Color("#000000") } };
  /** Walking surfaces whose texture has a snow-free twin. */
  const swappable: { material: THREE.MeshLambertMaterial; snowy: THREE.DataTexture; bare: THREE.DataTexture | null }[] = [];

  const terrain = scene.getObjectByName("terrain") as THREE.Mesh;
  let splat: TerrainMaterial | null = null;
  let mask: LawnMask | null = null;
  let context: EdgeContext | null = null;
  const group = new THREE.Group();
  group.name = "ground-details";
  scene.add(group);
  const materials = new Map<string, THREE.MeshLambertMaterial>();
  /** `layer` orders flat surfaces in the depth buffer, where millimetre lifts are too small far away. */
  const materialFor = (name: string, parameters: THREE.MeshLambertMaterialParameters, layer = 0): THREE.MeshLambertMaterial => {
    let material = materials.get(name);
    if (material) return material;
    material = new THREE.MeshLambertMaterial(parameters);
    if (layer) {
      material.polygonOffset = true;
      material.polygonOffsetFactor = -layer;
      material.polygonOffsetUnits = -4 * layer;
    }
    wettable(material, wetness);
    const map = parameters.map as THREE.DataTexture | undefined;
    if (map) swappable.push({ material, snowy: map, bare: null });
    materials.set(name, material);
    return material;
  };
  const surfaceMaterial = (key: string, surface: (typeof SURFACES)[number]): THREE.MeshLambertMaterial => {
    const layer = key.startsWith("road") ? 6 : { asphalt: 2, concrete: 3, pavers: 4, wood: 5 }[surface];
    // Walkways get a faint warm lift, so they stay readable against blue snow at dusk.
    return materialFor(key, { map: texture(surface), emissive: key.startsWith("walk") ? "#1c120c" : ROAD_SKY_GLOW }, layer);
  };
  const detailMaterials = {
    "paint-white": () => materialFor("paint-white", { color: "#c9d0dc" }, 8),
    "paint-yellow": () => materialFor("paint-yellow", { color: "#d9a83f" }, 8),
    curbs: () => materialFor("curbs", { vertexColors: true }),
    stairs: () => materialFor("stairs", { vertexColors: true }),
    walls: () => materialFor("walls", { map: texture("stone"), emissive: "#14161f" }, 1),
    "wall-coping": () => materialFor("wall-coping", { vertexColors: true }),
  } as const;
  let coping: THREE.MeshLambertMaterial | null = null;

  const place = (
    name: string, builder: MeshBuilder, material: THREE.MeshLambertMaterial, suffix: string, hidden: boolean,
  ): THREE.Mesh | null => {
    if (!builder.triangles) return null;
    const object = new THREE.Mesh(builder.geometry(), material);
    object.name = suffix ? `${name}:${suffix}` : name;
    object.visible = !hidden;
    // They lie over the terrain, so without this its shadows would stop at every street and path.
    object.receiveShadow = true;
    group.add(object);
    return object;
  };

  let shown: Environment | null = null;
  const layer: Layer = {
    update() {
      if (!splat) return;
      const environment = environmentOf(scene);
      const sheen = scene.fog instanceof THREE.Fog ? scene.fog.color : null;
      if (sheen) wetness.uSheen.value.copy(sheen);
      if (environment === shown) return;
      shown = environment;
      wetness.uWet.value = environment.wet;
      splat.setSurface(environment.snowCover, texture(environment.season === "autumn" ? "leaves" : "lawn"));
      // Paths are swept under a dusting, so only winter keeps snow in their textures.
      const winter = environment.season === "winter";
      for (const entry of swappable) {
        if (winter) entry.material.map = entry.snowy;
        else entry.material.map = (entry.bare ??= withoutSnow(entry.snowy));
      }
      // The coping stones lose their white caps with the snow.
      coping?.color.set(environment.snowCover > 0 ? "#ffffff" : "#8f8d92");
    },
  };

  return {
    layer,
    edges: () => context!,
    reserveMaterials() {
      for (const role of ["road", "walk"] as const) for (const surface of SURFACES) surfaceMaterial(`${role}-${surface}`, surface);
      for (const make of Object.values(detailMaterials)) make();
      // Hidden and empty: only so that the warm-up compiles every material, whether or not ring 0 has a mesh of it.
      for (const [name, material] of materials) group.add(warmMesh(material, name));
    },
    async start(region) {
      const old = terrain.material as THREE.MeshLambertMaterial;
      old.map?.dispose();
      old.dispose();
      const endMask = span("ground:mask");
      const { minX, minZ, cellSize, cols, rows } = world.terrain;
      mask = createLawnMask(world, minX, minZ, (cols - 1) * cellSize, (rows - 1) * cellSize);
      await sliced(mask.paint(region));
      splat = await sliced(terrainMaterialSteps(world, {
        snow: texture("snow"), packed: texture("packed"), lawn: texture("lawn"), soil: texture("soil"),
        paved: withoutSnow(texture("concrete")),
      }, mask));
      endMask();
      wettable(splat, wetness);
      terrain.material = splat;
      await yieldToEventLoop();
      const endContext = span("ground:context");
      context = edgeContext(world);
      endContext();
    },
    async paintMask(region) {
      await sliced(mask!.paint(region));
      mask!.texture.needsUpdate = true;
    },
    async build(part = {}) {
      const suffix = part.suffix ?? "";
      const made: THREE.Mesh[] = [];
      const keep = (object: THREE.Mesh | null): void => {
        if (object) made.push(object);
      };
      await yieldToEventLoop();
      const endSurfaces = span("ground:surfaces");
      const surfaces = await sliced(surfaceSteps(world, context!, part.region));
      endSurfaces();
      for (const [key, { surface, mesh }] of surfaces) {
        if (!mesh.triangles) continue;
        keep(place(key, mesh, surfaceMaterial(key, surface), suffix, part.hidden === true));
      }
      await yieldToEventLoop();
      const endDetails = span("ground:details");
      const details = await sliced(detailSteps(world, context!, { ribbon: part.ribbon, walls: part.walls }));
      endDetails();
      for (const name of ["paint-white", "paint-yellow", "curbs", "stairs", "walls", "wall-coping"] as const) {
        const builder = ({ "paint-white": details.white, "paint-yellow": details.yellow, curbs: details.curbs, stairs: details.stairs, walls: details.walls, "wall-coping": details.coping })[name];
        if (!builder.triangles) continue;
        const material = detailMaterials[name]();
        if (name === "wall-coping") coping = material;
        keep(place(name, builder, material, suffix, part.hidden === true));
      }
      return made;
    },
  };
}

export const ground: AsyncLayerFactory = async (context) => {
  const builder = createGround(context);
  await builder.start();
  await builder.build();
  return builder.layer;
};
