/** ART-111.3: one-draw soft steam puffs. */
import * as THREE from "three";
import type { SteamState } from "./steamVents.ts";

const MAX = 32;
const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _up = new THREE.Vector3(0, 1, 0);

export interface SteamView {
  root: THREE.Group;
  sync(state: SteamState): void;
  dispose(): void;
}

export function createSteamView(): SteamView {
  const root = new THREE.Group();
  root.name = "steam-vents";
  const geo = new THREE.SphereGeometry(0.55, 6, 4);
  const mat = new THREE.MeshBasicMaterial({
    color: "#dfe6ee",
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.name = "steam-puffs";
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.count = 0;
  mesh.frustumCulled = false;
  root.add(mesh);
  root.visible = false;

  return {
    root,
    sync(state) {
      const n = Math.min(state.vents.length, MAX);
      mesh.count = n;
      root.visible = n > 0 && state.density !== "off";
      for (let i = 0; i < n; i++) {
        const vent = state.vents[i]!;
        const rise = (Math.sin(state.time * 0.7 + vent.phase) + 1) * 0.5;
        const drift = Math.sin(state.time * 0.35 + vent.phase * 1.7) * 0.4;
        _position.set(vent.x + drift, vent.y + rise * 2.2, vent.z);
        _quaternion.setFromAxisAngle(_up, vent.phase + state.time * 0.2);
        const s = 0.7 + rise * 1.1;
        _scale.set(s, s * 1.35, s);
        _matrix.compose(_position, _quaternion, _scale);
        mesh.setMatrixAt(i, _matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mat.opacity = 0.22 + 0.18 * Math.sin(state.time * 0.5 + 0.3);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      root.remove(mesh);
    },
  };
}
