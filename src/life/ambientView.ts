/** ART-111: one-draw instanced ambient students, squirrels, and simple cars. */
import * as THREE from "three";
import type { AmbientState, AmbientWalker } from "./ambientWalkers.ts";

const MAX_FIGURES = 64;
const MAX_CARS = 12;
const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _scale = new THREE.Vector3(1, 1, 1);
const _up = new THREE.Vector3(0, 1, 0);
const STUDENT = new THREE.Color("#4a5d73");
const SQUIRREL = new THREE.Color("#8a5a2b");
const CAR_BODY = [
  new THREE.Color("#5c6570"),
  new THREE.Color("#7a6a58"),
  new THREE.Color("#3e4a3c"),
  new THREE.Color("#6b5050"),
];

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
  return mergeParts([body, head, coat]);
}

/** Original low-poly car: box body + cabin, no logos or plates. */
function carGeometry(): THREE.BufferGeometry {
  const body = new THREE.BoxGeometry(1.7, 0.55, 3.4);
  body.translate(0, 0.45, 0);
  const cabin = new THREE.BoxGeometry(1.45, 0.55, 1.6);
  cabin.translate(0, 0.95, -0.15);
  return mergeParts([body, cabin]);
}

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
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

function place(mesh: THREE.InstancedMesh, index: number, w: AmbientWalker, scale: number, color: THREE.Color): void {
  _position.set(w.x, w.y, w.z);
  _quaternion.setFromAxisAngle(_up, w.yaw);
  _scale.set(scale, scale, scale);
  _matrix.compose(_position, _quaternion, _scale);
  mesh.setMatrixAt(index, _matrix);
  mesh.setColorAt(index, color);
}

export function createAmbientView(): AmbientView {
  const root = new THREE.Group();
  root.name = "ambient-walkers";
  const figGeo = figureGeometry();
  const carGeo = carGeometry();
  const mat = new THREE.MeshLambertMaterial({ color: "#ffffff" });
  const figures = new THREE.InstancedMesh(figGeo, mat, MAX_FIGURES);
  figures.name = "ambient-life";
  figures.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  figures.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_FIGURES * 3), 3);
  figures.castShadow = false;
  figures.receiveShadow = false;
  figures.count = 0;
  const cars = new THREE.InstancedMesh(carGeo, mat, MAX_CARS);
  cars.name = "ambient-cars";
  cars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cars.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_CARS * 3), 3);
  cars.castShadow = false;
  cars.receiveShadow = false;
  cars.count = 0;
  root.add(figures, cars);
  root.visible = false;

  return {
    root,
    sync(state) {
      let fi = 0;
      let ci = 0;
      for (const w of state.walkers) {
        if (w.kind === "car") {
          if (ci >= MAX_CARS) continue;
          place(cars, ci, w, 1, CAR_BODY[ci % CAR_BODY.length]!);
          ci += 1;
        } else {
          if (fi >= MAX_FIGURES) continue;
          place(figures, fi, w, w.kind === "squirrel" ? 0.35 : 1, w.kind === "squirrel" ? SQUIRREL : STUDENT);
          fi += 1;
        }
      }
      figures.count = fi;
      cars.count = ci;
      root.visible = (fi > 0 || ci > 0) && state.density !== "off";
      figures.instanceMatrix.needsUpdate = true;
      cars.instanceMatrix.needsUpdate = true;
      if (figures.instanceColor) figures.instanceColor.needsUpdate = true;
      if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
    },
    dispose() {
      figGeo.dispose();
      carGeo.dispose();
      mat.dispose();
      root.remove(figures, cars);
    },
  };
}
