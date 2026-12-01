/** ART-111: one-draw instanced ambient students and squirrels. */
import * as THREE from "three";
import type { AmbientState } from "./ambientWalkers.ts";

const MAX = 64;
const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _up = new THREE.Vector3(0, 1, 0);
const _color = new THREE.Color();
const STUDENT = new THREE.Color("#4a5d73");
const SQUIRREL = new THREE.Color("#8a5a2b");

export interface AmbientView {
  root: THREE.Group;
  sync(state: AmbientState): void;
  dispose(): void;
}

function figureGeometry(): THREE.BufferGeometry {
  const body = new THREE.CapsuleGeometry(0.22, 0.7, 2, 6);
  body.translate(0, 0.85, 0);
  const head = new THREE.SphereGeometry(0.18, 6, 4);
  head.translate(0, 1.55, 0);
  const coat = new THREE.BoxGeometry(0.55, 0.55, 0.35);
  coat.translate(0, 1.05, 0);
  const merged = new THREE.BufferGeometry();
  const parts = [body, head, coat];
  const positions: number[] = [];
  const normals: number[] = [];
  for (const part of parts) {
    const pos = part.getAttribute("position");
    const nor = part.getAttribute("normal");
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (nor) normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      else normals.push(0, 1, 0);
    }
    part.dispose();
  }
  merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  merged.computeBoundingSphere();
  return merged;
}

export function createAmbientView(): AmbientView {
  const root = new THREE.Group();
  root.name = "ambient-walkers";
  const geo = figureGeometry();
  const mat = new THREE.MeshLambertMaterial({ color: "#ffffff" });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.name = "ambient-life";
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.count = 0;
  root.add(mesh);
  root.visible = false;

  return {
    root,
    sync(state) {
      const n = Math.min(state.walkers.length, MAX);
      mesh.count = n;
      root.visible = n > 0 && state.density !== "off";
      for (let i = 0; i < n; i++) {
        const w = state.walkers[i]!;
        const scale = w.kind === "squirrel" ? 0.35 : 1;
        _position.set(w.x, w.y, w.z);
        _quaternion.setFromAxisAngle(_up, w.yaw);
        _scale.set(scale, scale, scale);
        _matrix.compose(_position, _quaternion, _scale);
        mesh.setMatrixAt(i, _matrix);
        _color.copy(w.kind === "squirrel" ? SQUIRREL : STUDENT);
        mesh.setColorAt(i, _color);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      root.remove(mesh);
    },
  };
}
