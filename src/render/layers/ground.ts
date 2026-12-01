/**
 * ART-105 and ART-104: tiled snow ground in place of the stretched texture, with street, walkway,
 * paint, curb, stair and steep-face meshes that sit on the terrain triangles.
 */
import * as THREE from "three";
import type { LayerFactory } from "../layer.ts";
import { buildDetails, buildSurfaces, edgeContext } from "./ground/build.ts";
import type { MeshBuilder } from "./ground/mesh.ts";
import { terrainMaterial } from "./ground/terrainMaterial.ts";
import { TEXTURES } from "./ground/textures.ts";

export const ground: LayerFactory = ({ renderer, scene, world }) => {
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

  const terrain = scene.getObjectByName("terrain") as THREE.Mesh;
  const old = terrain.material as THREE.MeshLambertMaterial;
  old.map?.dispose();
  old.dispose();
  terrain.material = terrainMaterial(world, texture("snow"), texture("packed"));

  const group = new THREE.Group();
  group.name = "ground-details";
  scene.add(group);
  /** `layer` orders flat surfaces in the depth buffer, where millimetre lifts are too small far away. */
  const add = (name: string, mesh: MeshBuilder, parameters: THREE.MeshLambertMaterialParameters, layer = 0): void => {
    if (!mesh.triangles) return;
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
  };

  const context = edgeContext(world);
  for (const [key, { surface, mesh }] of buildSurfaces(world, context)) {
    const layer = key.startsWith("road") ? 6 : { asphalt: 2, concrete: 3, pavers: 4, wood: 5 }[surface];
    // Walkways get a faint warm lift, so they stay readable against blue snow at dusk.
    add(key, mesh, { map: texture(surface), emissive: key.startsWith("walk") ? "#1c120c" : "#000000" }, layer);
  }
  const details = buildDetails(world, context);
  add("paint-white", details.white, { color: "#c9d0dc" }, 8);
  add("paint-yellow", details.yellow, { color: "#d9a83f" }, 8);
  add("curbs", details.curbs, { vertexColors: true });
  add("stairs", details.stairs, { vertexColors: true });
  add("walls", details.walls, { map: texture("stone"), emissive: "#14161f" }, 1);
  add("wall-coping", details.coping, { vertexColors: true });
  return {};
};
