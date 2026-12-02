/**
 * The temporary snow mounds of the arena the player's match is in (FEAT-307.2). One instanced mesh, hidden
 * (no draw call) in free roam. The same mounds are solid for walking through `PropCollision.setTemporaryPosts`
 * and stop balls on the server, so what you see is what covers you.
 */
import * as THREE from "three";
import { PALETTE } from "../render/tokens.ts";
import type { Post } from "../world/propCollision.ts";
import type { Arena } from "./arenas.ts";

const MAX = 12;

export interface ArenaView {
  root: THREE.Group;
  /** Shows the arena's mounds standing on the ground, or hides them with null. */
  show(arena: Arena | null, groundAt: (x: number, z: number) => number): void;
  /** The mounds as solid posts for the collision, standing on the ground. */
  posts(arena: Arena | null, groundAt: (x: number, z: number) => number): Post[];
  dispose(): void;
}

export function mountPosts(arena: Arena | null, groundAt: (x: number, z: number) => number): Post[] {
  if (!arena) return [];
  return arena.mounds.map((m) => {
    const base = groundAt(m.x, m.z);
    return { x: m.x, z: m.z, radius: m.r, base, top: base + m.h };
  });
}

export function createArenaView(): ArenaView {
  const root = new THREE.Group();
  const geometry = new THREE.SphereGeometry(1, 12, 8);
  const material = new THREE.MeshStandardMaterial({ color: PALETTE.snowLight, roughness: 1, flatShading: true });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX);
  mesh.count = 0;
  mesh.visible = false;
  mesh.frustumCulled = false;
  root.add(mesh);
  const matrix = new THREE.Matrix4();
  return {
    root,
    show(arena, groundAt) {
      const mounds = arena ? arena.mounds.slice(0, MAX) : [];
      mounds.forEach((m, i) => {
        // A dome: the lower half of the sphere is under the ground.
        matrix.compose(new THREE.Vector3(m.x, groundAt(m.x, m.z), m.z), new THREE.Quaternion(), new THREE.Vector3(m.r, m.h, m.r));
        mesh.setMatrixAt(i, matrix);
      });
      mesh.count = mounds.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = mounds.length > 0;
    },
    posts: (arena, groundAt) => mountPosts(arena, groundAt),
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
