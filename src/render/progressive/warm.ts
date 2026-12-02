import * as THREE from "three";

/**
 * A mesh that draws nothing (one triangle with no area) and is hidden, for a material that no mesh of the
 * first ring uses yet. The warm-up shows everything for a moment, so this makes the material's shader
 * and uploads its textures before Play; a later ring that does use it then draws without a compile.
 */
export function warmMesh(material: THREE.Material, name: string): THREE.Mesh {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 2));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `warm:${name}`;
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
}
