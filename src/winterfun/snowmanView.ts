/**
 * Draws the snowmen as small instanced meshes (FEAT-225): one for every ball (plus the ball being rolled) and
 * one each for the carrot, scarf, buttons and hat. At most five draw calls, none when there is nothing to show.
 */
import * as THREE from "three";
import { PALETTE } from "../render/tokens.ts";
import { accessoryPlacements, ballSpheres, MAX_BALLS, MAX_SNOWMEN, type Accessory, type Snowman } from "./snowmanLogic.ts";

/** The head and the body ball the accessory shapes below are modelled for; instances scale to fit. */
const HEAD_REF = 0.4;
const BODY_REF = 0.5;

function cone(): THREE.BufferGeometry {
  const geometry = new THREE.ConeGeometry(0.055, 0.3, 6);
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, 0, HEAD_REF + 0.1);
  return geometry;
}

function scarf(): THREE.BufferGeometry {
  const ring = new THREE.CylinderGeometry(HEAD_REF * 0.8, HEAD_REF * 0.88, 0.1, 10, 1, true);
  ring.translate(0, -HEAD_REF * 0.72, 0);
  const tail = new THREE.BoxGeometry(0.1, 0.34, 0.04);
  tail.translate(0.17, -HEAD_REF * 0.72 - 0.2, HEAD_REF * 0.72);
  return mergeSimple([ring, tail]);
}

function buttons(): THREE.BufferGeometry {
  const parts = [0.28, 0, -0.28].map((dy) => {
    const part = new THREE.IcosahedronGeometry(0.045, 0);
    part.translate(0, dy * (BODY_REF / 0.5), BODY_REF * 0.97 - Math.abs(dy) * 0.16);
    return part;
  });
  return mergeSimple(parts);
}

function hat(): THREE.BufferGeometry {
  const brim = new THREE.CylinderGeometry(HEAD_REF * 0.85, HEAD_REF * 0.85, 0.04, 10);
  brim.translate(0, HEAD_REF * 0.8, 0);
  const crown = new THREE.CylinderGeometry(HEAD_REF * 0.5, HEAD_REF * 0.55, 0.28, 10);
  crown.translate(0, HEAD_REF * 0.8 + 0.16, 0);
  return mergeSimple([brim, crown]);
}

/** Merges plain position/normal geometries (the shapes above have no other attributes worth keeping). */
function mergeSimple(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
  const flat = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const positions = new Float32Array(flat.reduce((sum, part) => sum + part.getAttribute("position").count * 3, 0));
  let offset = 0;
  for (const part of flat) {
    positions.set(part.getAttribute("position").array as Float32Array, offset);
    offset += part.getAttribute("position").count * 3;
  }
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.computeVertexNormals();
  return merged;
}

const LOOKS: Record<Accessory, { geometry: () => THREE.BufferGeometry; color: string }> = {
  carrot: { geometry: cone, color: "#e9801f" },
  scarf: { geometry: scarf, color: PALETTE.accent },
  buttons: { geometry: buttons, color: PALETTE.deepShadow },
  hat: { geometry: hat, color: PALETTE.deepShadow },
};

export interface SnowmanFrame {
  snowmen: readonly Snowman[];
  /** 1 fully built, 0 melted away. */
  melt: number;
  /** The ball being rolled, if any. */
  rolling: { x: number; y: number; z: number; r: number } | null;
}

export interface SnowmanView {
  root: THREE.Group;
  sync(frame: SnowmanFrame): void;
}

export function createSnowmanView(): SnowmanView {
  const root = new THREE.Group();
  root.name = "snowmen";
  root.visible = false;
  const snow = new THREE.MeshLambertMaterial({ color: "#f4f7fc", flatShading: true });
  const ballCapacity = MAX_SNOWMEN * MAX_BALLS + 1;
  const balls = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), snow, ballCapacity);
  balls.name = "snowman-balls";
  balls.frustumCulled = false;
  root.add(balls);

  const things = new Map<Accessory, THREE.InstancedMesh>();
  for (const kind of Object.keys(LOOKS) as Accessory[]) {
    const look = LOOKS[kind];
    const mesh = new THREE.InstancedMesh(
      look.geometry(),
      new THREE.MeshLambertMaterial({ color: look.color, flatShading: true, side: THREE.DoubleSide }),
      MAX_SNOWMEN,
    );
    mesh.name = `snowman-${kind}`;
    mesh.frustumCulled = false;
    things.set(kind, mesh);
    root.add(mesh);
  }

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);

  function sync(frame: SnowmanFrame): void {
    const shown = frame.melt > 0.001;
    root.visible = shown;
    if (!shown) return;
    // Melting squashes a snowman down into the snow before it vanishes.
    const squash = Math.max(0.02, frame.melt);
    let ballCount = 0;
    const accessoryCounts = new Map<Accessory, number>();
    for (const snowman of frame.snowmen) {
      rotation.setFromAxisAngle(up, snowman.yaw);
      for (const sphere of ballSpheres(snowman)) {
        position.set(snowman.x, snowman.y + sphere.y * squash, snowman.z);
        const spread = sphere.r * (1 + (1 - squash) * 0.3);
        scale.set(spread, sphere.r * squash, spread);
        balls.setMatrixAt(ballCount++, matrix.compose(position, rotation, scale));
      }
      for (const item of accessoryPlacements(snowman)) {
        const mesh = things.get(item.kind)!;
        const index = accessoryCounts.get(item.kind) ?? 0;
        accessoryCounts.set(item.kind, index + 1);
        const fit = item.r / (item.kind === "buttons" ? BODY_REF : HEAD_REF);
        position.set(snowman.x, snowman.y + item.y * squash, snowman.z);
        scale.set(fit, fit * squash, fit);
        mesh.setMatrixAt(index, matrix.compose(position, rotation, scale));
      }
    }
    const rolling = frame.rolling;
    if (rolling) {
      rotation.identity();
      position.set(rolling.x, rolling.y + rolling.r * 0.9, rolling.z);
      scale.setScalar(rolling.r);
      balls.setMatrixAt(ballCount++, matrix.compose(position, rotation, scale));
    }
    balls.count = ballCount;
    balls.visible = ballCount > 0;
    balls.instanceMatrix.needsUpdate = true;
    for (const [kind, mesh] of things) {
      const count = accessoryCounts.get(kind) ?? 0;
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  return { root, sync };
}
