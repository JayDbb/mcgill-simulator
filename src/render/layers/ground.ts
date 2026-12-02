/**
 * ART-105 and ART-104: tiled snow ground in place of the stretched texture, with street, walkway,
 * paint, curb, stair and steep-face meshes that sit on the terrain triangles. Season and weather
 * (FEAT-204) swap the textures and wet the surfaces; no mesh is added or rebuilt for them.
 */
import * as THREE from "three";
import { environmentOf, type Environment } from "../environment.ts";
import { span } from "../../core/perf.ts";
import { sliced, yieldToEventLoop } from "../../core/slice.ts";
import type { AsyncLayerFactory } from "../layer.ts";
import { detailSteps, edgeContext, surfaceSteps } from "./ground/build.ts";
import type { MeshBuilder } from "./ground/mesh.ts";
import { terrainMaterialSteps } from "./ground/terrainMaterial.ts";
import { TEXTURES, withoutSnow } from "./ground/textures.ts";
import { wettable, type WetUniforms } from "./ground/wet.ts";

export const ground: AsyncLayerFactory = async ({ renderer, scene, world }) => {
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
  const old = terrain.material as THREE.MeshLambertMaterial;
  old.map?.dispose();
  old.dispose();
  const endMask = span("ground:mask");
  const splat = await sliced(terrainMaterialSteps(world, {
    snow: texture("snow"), packed: texture("packed"), lawn: texture("lawn"), soil: texture("soil"),
    paved: withoutSnow(texture("concrete")),
  }));
  endMask();
  wettable(splat, wetness);
  terrain.material = splat;

  const group = new THREE.Group();
  group.name = "ground-details";
  scene.add(group);
  /** `layer` orders flat surfaces in the depth buffer, where millimetre lifts are too small far away. */
  const add = (
    name: string, mesh: MeshBuilder, parameters: THREE.MeshLambertMaterialParameters, layer = 0,
  ): THREE.MeshLambertMaterial | null => {
    if (!mesh.triangles) return null;
    const material = new THREE.MeshLambertMaterial(parameters);
    if (layer) {
      material.polygonOffset = true;
      material.polygonOffsetFactor = -layer;
      material.polygonOffsetUnits = -4 * layer;
    }
    const object = new THREE.Mesh(mesh.geometry(), material);
    object.name = name;
    // They lie over the terrain, so without this its shadows would stop at every street and path.
    object.receiveShadow = true;
    group.add(object);
    wettable(material, wetness);
    const map = parameters.map as THREE.DataTexture | undefined;
    if (map) swappable.push({ material, snowy: map, bare: null });
    return material;
  };

  await yieldToEventLoop();
  const endContext = span("ground:context");
  const context = edgeContext(world);
  endContext();
  const endSurfaces = span("ground:surfaces");
  const surfaces = await sliced(surfaceSteps(world, context));
  endSurfaces();
  for (const [key, { surface, mesh }] of surfaces) {
    const layer = key.startsWith("road") ? 6 : { asphalt: 2, concrete: 3, pavers: 4, wood: 5 }[surface];
    // Walkways get a faint warm lift, so they stay readable against blue snow at dusk.
    add(key, mesh, { map: texture(surface), emissive: key.startsWith("walk") ? "#1c120c" : "#000000" }, layer);
  }
  await yieldToEventLoop();
  const endDetails = span("ground:details");
  const details = await sliced(detailSteps(world, context));
  endDetails();
  add("paint-white", details.white, { color: "#c9d0dc" }, 8);
  add("paint-yellow", details.yellow, { color: "#d9a83f" }, 8);
  add("curbs", details.curbs, { vertexColors: true });
  add("stairs", details.stairs, { vertexColors: true });
  add("walls", details.walls, { map: texture("stone"), emissive: "#14161f" }, 1);
  const coping = add("wall-coping", details.coping, { vertexColors: true });

  let shown: Environment | null = null;
  return {
    update() {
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
};
