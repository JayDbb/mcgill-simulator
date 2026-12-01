/**
 * Draws the winter activities as flat-coloured low-poly shapes. At most three draw calls: the sled
 * being ridden, the signs with their spare sleds (instanced), and every bit of loose snow (instanced).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PALETTE } from "../render/tokens.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";
import type { SledState } from "./sled.ts";
import { SNOWBALL, type SnowballState } from "./snowball.ts";
import { SLED_SPOTS, signPosition } from "./spots.ts";

/** Signs farther than this are left out, so distant views cost nothing. */
const SIGN_RANGE = 120;
const BITS = 9;
const SPRAY = 10;
const MAX_FLAKES = 1 + SNOWBALL.maxInFlight + SNOWBALL.maxPuffs * BITS + SPRAY;

function block(color: string, w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0): THREE.BufferGeometry {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geometry.rotateX(tilt);
  geometry.translate(x, y, z);
  const tint = new THREE.Color(color);
  const count = geometry.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) tint.toArray(colors, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** A small red sled facing -z, with its origin on the snow. */
function sledBlocks(x = 0): THREE.BufferGeometry[] {
  return [
    block(PALETTE.accent, 0.54, 0.07, 1.05, x, 0.2, 0.05),
    block(PALETTE.accent, 0.54, 0.07, 0.26, x, 0.28, -0.56, 0.65),
    block(PALETTE.deepShadow, 0.07, 0.07, 1.2, x - 0.22, 0.05, 0),
    block(PALETTE.deepShadow, 0.07, 0.07, 1.2, x + 0.22, 0.05, 0),
    ...[-0.22, 0.22].flatMap((side) =>
      [-0.38, 0.4].map((z) => block(PALETTE.limestone, 0.05, 0.14, 0.08, x + side, 0.12, z))),
  ];
}

export interface ActivityFrame {
  winter: boolean;
  /** The walker's feet, as drawn this frame. */
  player: Vec3;
  facing: number;
  sled: SledState | null;
  snow: SnowballState;
  reducedMotion: boolean;
  /** Seconds, for the spray. */
  time: number;
}

export interface ActivityView {
  root: THREE.Group;
  sync(frame: ActivityFrame): void;
}

export function createActivityView(collision: WorldCollision): ActivityView {
  const root = new THREE.Group();
  root.name = "winter-activities";
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

  const sled = new THREE.Mesh(mergeGeometries(sledBlocks()), solid);
  sled.name = "activity-sled";
  sled.rotation.order = "YXZ";
  sled.visible = false;
  root.add(sled);

  // A post with an amber board showing a sled, and a spare sled beside it.
  const sign = mergeGeometries([
    block(PALETTE.brick, 0.14, 1.9, 0.14, 0, 0.95, 0),
    block(PALETTE.warmLight, 0.95, 0.65, 0.08, 0, 1.85, 0),
    block(PALETTE.accent, 0.56, 0.12, 0.12, 0, 1.88, 0),
    block(PALETTE.deepShadow, 0.66, 0.06, 0.12, 0, 1.69, 0),
    block(PALETTE.deepShadow, 0.07, 0.18, 0.11, -0.18, 1.77, 0),
    block(PALETTE.deepShadow, 0.07, 0.18, 0.11, 0.18, 1.77, 0),
    block(PALETTE.snowLight, 1.02, 0.1, 0.16, 0, 2.23, 0),
    ...sledBlocks(-0.85),
  ]);
  const signs = new THREE.InstancedMesh(sign, solid, SLED_SPOTS.length);
  signs.name = "activity-sled-signs";
  signs.frustumCulled = false;
  signs.count = 0;
  signs.visible = false;
  root.add(signs);

  const flakes = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(SNOWBALL.radius, 0),
    new THREE.MeshLambertMaterial({ color: PALETTE.snowLight, emissive: PALETTE.snowShade, emissiveIntensity: 0.35, flatShading: true }),
    MAX_FLAKES,
  );
  flakes.name = "activity-snow";
  flakes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flakes.frustumCulled = false;
  flakes.count = 0;
  flakes.visible = false;
  root.add(flakes);

  const dummy = new THREE.Object3D();
  let used = 0;
  const flake = (x: number, y: number, z: number, scale: number): void => {
    if (used >= MAX_FLAKES) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    flakes.setMatrixAt(used++, dummy.matrix);
  };

  return {
    root,
    sync({ winter, player, facing, sled: riding, snow, reducedMotion, time }) {
      root.visible = winter;
      if (!winter) return;

      sled.visible = riding !== null;

      let shown = 0;
      for (const spot of SLED_SPOTS) {
        const at = signPosition(spot);
        if (Math.hypot(at.x - player.x, at.z - player.z) > SIGN_RANGE) continue;
        dummy.position.set(at.x, collision.terrainHeight(at.x, at.z), at.z);
        dummy.rotation.set(0, -spot.yaw, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        signs.setMatrixAt(shown++, dummy.matrix);
      }
      signs.count = shown;
      signs.visible = shown > 0;
      signs.instanceMatrix.needsUpdate = true;

      used = 0;
      if (riding) {
        sled.position.set(player.x, player.y, player.z);
        sled.rotation.set(riding.pitch, -facing, 0);
        if (!reducedMotion && riding.speed > 2.5) {
          // Snow thrown up behind the runners.
          for (let i = 0; i < SPRAY; i++) {
            const t = (time * 2.2 + i / SPRAY) % 1;
            const side = (i % 2 ? 1 : -1) * (0.3 + t * 0.35);
            const back = 0.5 + t * 1.3;
            flake(
              player.x - Math.sin(facing) * back + Math.cos(facing) * side,
              player.y + 0.1 + Math.sin(t * Math.PI) * 0.3,
              player.z + Math.cos(facing) * back + Math.sin(facing) * side,
              (1 - t) * Math.min(1, riding.speed / 6) * 0.8,
            );
          }
        }
      }
      if (snow.hand !== "empty") {
        // In front of the chest, growing while it is packed.
        const grown = snow.hand === "ready" ? 1 : Math.min(1, snow.packed / SNOWBALL.packSeconds);
        flake(
          player.x + Math.cos(facing) * 0.34 + Math.sin(facing) * 0.25,
          player.y + 1.05,
          player.z + Math.sin(facing) * 0.34 - Math.cos(facing) * 0.25,
          0.4 + grown * 0.8,
        );
      }
      for (const ball of snow.balls) flake(ball.position.x, ball.position.y, ball.position.z, 1.2);
      for (const puff of snow.puffs) {
        const t = puff.age / SNOWBALL.puffSeconds;
        const { x, y, z } = puff.position;
        if (reducedMotion) {
          // One still clump that melts away, with nothing flying.
          flake(x, y + 0.05, z, 2.4 * (1 - t));
          continue;
        }
        for (let i = 0; i < BITS; i++) {
          const angle = i * 2.4;
          const spread = (0.15 + (i % 3) * 0.12) * Math.sqrt(t) * 2;
          flake(
            x + Math.cos(angle) * spread,
            y + 0.05 + (i % 4) * 0.12 * Math.sin(t * Math.PI),
            z + Math.sin(angle) * spread,
            (1 - t * t) * (2 - (i % 3) * 0.4),
          );
        }
      }
      flakes.count = used;
      flakes.visible = used > 0;
      flakes.instanceMatrix.needsUpdate = true;
    },
  };
}
