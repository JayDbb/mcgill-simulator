/** Campus Dash markers and capture flash (TEST-502.3). One draw for posts; one for the flash. */
import * as THREE from "three";
import type { DashPoint, DashState } from "../player/dash.ts";

const PENDING = new THREE.Color("#c9a227");
const CAPTURED = new THREE.Color("#2f9e44");
const FLASH_GOLD = new THREE.Color("#ffd666");
const FLASH_GREEN = new THREE.Color("#69db7c");

export interface DashView {
  root: THREE.Group;
  sync(state: DashState, collisionY: (x: number, z: number) => number): void;
  dispose(): void;
}

export function createDashView(points: readonly DashPoint[]): DashView {
  const root = new THREE.Group();
  root.name = "dash-view";
  root.visible = false;

  const geo = new THREE.CylinderGeometry(0.35, 0.45, 1.6, 8);
  const mat = new THREE.MeshLambertMaterial({ color: PENDING });
  const posts = new THREE.InstancedMesh(geo, mat, points.length);
  posts.name = "dash-posts";
  posts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Instance color needs an attribute; InstancedMesh supports setColorAt.
  posts.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(points.length * 3), 3);
  root.add(posts);

  const flashMat = new THREE.MeshBasicMaterial({
    color: FLASH_GOLD,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 10), flashMat);
  flash.name = "dash-capture-flash";
  flash.visible = false;
  root.add(flash);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const sync = (state: DashState, collisionY: (x: number, z: number) => number): void => {
    const active = state.phase === "running" || state.phase === "finished";
    root.visible = active;
    if (!active) {
      flash.visible = false;
      return;
    }
    points.forEach((point, i) => {
      const y = collisionY(point.x, point.z) + 0.8;
      dummy.position.set(point.x, y, point.z);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
      color.copy(state.captured.includes(point.id) ? CAPTURED : PENDING);
      posts.setColorAt(i, color);
    });
    posts.instanceMatrix.needsUpdate = true;
    if (posts.instanceColor) posts.instanceColor.needsUpdate = true;

    if (state.lastCaptureId && state.captureFlash > 0) {
      const point = points.find((p) => p.id === state.lastCaptureId);
      if (point) {
        const t = state.captureFlash / 0.85;
        flash.visible = true;
        flash.position.set(point.x, collisionY(point.x, point.z) + 1.2, point.z);
        flash.scale.setScalar(1.2 + (1 - t) * 1.4);
        flashMat.color.copy(FLASH_GOLD).lerp(FLASH_GREEN, 1 - t);
        flashMat.opacity = 0.25 + t * 0.6;
      }
    } else {
      flash.visible = false;
    }
  };

  return {
    root,
    sync,
    dispose() {
      geo.dispose();
      mat.dispose();
      flash.geometry.dispose();
      flashMat.dispose();
    },
  };
}
