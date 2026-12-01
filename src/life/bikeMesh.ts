/** Simple accent-red bicycle mesh for TEST-502.1 (not a skinned hero asset). One draw call. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BikeState } from "../player/bike.ts";
import { PALETTE } from "../render/tokens.ts";

function part(geo: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0): THREE.BufferGeometry {
  const g = geo.clone();
  g.rotateY(ry);
  g.translate(x, y, z);
  geo.dispose();
  return g;
}

export function createBikeMesh(): THREE.Group {
  const root = new THREE.Group();
  root.name = "bike";
  // Heading first, then pitch about the axle and lean about the frame.
  root.rotation.order = "YXZ";
  const parts = [
    part(new THREE.BoxGeometry(0.35, 0.12, 1.15), 0, 0.55, 0),
    part(new THREE.BoxGeometry(0.22, 0.08, 0.35), 0, 0.78, 0.15),
    part(new THREE.TorusGeometry(0.32, 0.04, 8, 16), 0, 0.32, -0.55, Math.PI / 2),
    part(new THREE.TorusGeometry(0.32, 0.04, 8, 16), 0, 0.32, 0.55, Math.PI / 2),
  ];
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("Could not merge bike geometry");
  parts.forEach((p) => p.dispose());
  // No castShadow: a parked bike must not raise the shadow-pass draw budget (smoke DRAW_LIMIT).
  const mesh = new THREE.Mesh(merged, new THREE.MeshLambertMaterial({ color: PALETTE.accent }));
  root.add(mesh);
  return root;
}

export function syncBikeMesh(mesh: THREE.Group, bike: BikeState): void {
  mesh.position.set(bike.position.x, bike.position.y, bike.position.z);
  // Heading first, so pitch and lean stay in the bike's own frame whichever way it faces.
  mesh.rotation.set(bike.pitch, -bike.yaw, bike.roll, "YXZ");
  mesh.visible = true;
}
