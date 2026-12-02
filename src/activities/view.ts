/**
 * Draws the winter activities as flat-coloured low-poly shapes. At most three draw calls: the sled
 * being ridden, the signs with their spare sleds (instanced), and every bit of loose snow (instanced).
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createSkiGear, type SkiGearFrame } from "../render/character/skiGear.ts";
import { PALETTE } from "../render/tokens.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";
import type { SledState } from "./sled.ts";
import { ballScale, SNOWBALL, type SnowballState } from "./snowball.ts";
import type { SkiState } from "./ski.ts";
import { SKI_SPOTS, skiSignPosition } from "./skiSpots.ts";
import { SLED_SPOTS, signPosition } from "./spots.ts";

/** Signs farther than this are left out, so distant views cost nothing. */
const SIGN_RANGE = 120;
const BITS = 9;
const SPRAY = 10;
/** Snow thrown up by skis; the flakes are the same instanced mesh as the sled's and the snowballs'. */
const SKI_SPRAY = 18;
/** Ski signs are drawn only this close, so a walk past the sled signs never adds a draw call. */
const SKI_SIGN_RANGE = 60;
/** Other players' balls and puffs (remoteSnowballs.ts) are drawn from the same mesh. */
const REMOTE_FLAKES = SNOWBALL.maxInFlight + SNOWBALL.maxPuffs * BITS;
const MAX_FLAKES = 1 + SNOWBALL.maxInFlight + SNOWBALL.maxPuffs * BITS + SPRAY + SKI_SPRAY + REMOTE_FLAKES;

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
export function sledGeometry(): THREE.BufferGeometry {
  return mergeGeometries(sledBlocks());
}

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
  /** Where the avatar's mitt holds the snowball, as drawn this frame. Null with nothing to show it by. */
  held: Vec3 | null;
  facing: number;
  sled: SledState | null;
  snow: SnowballState;
  reducedMotion: boolean;
  /** The skier, if skiing: the spray comes from its speed and edges. */
  ski?: SkiState | null;
  /** 0..1, how much snow the skis throw up this moment. */
  skiSpray?: number;
  /** The skis and poles of the avatar, null when not on skis. */
  skiGear?: SkiGearFrame | null;
  /** Seconds, for the spray. */
  time: number;
  /** Balls and puffs other players threw, drawn like the local ones. */
  remoteBalls?: SnowballState["balls"];
  remotePuffs?: SnowballState["puffs"];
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

  // The ski spot sign: a post with an ice-blue board showing two skis, and a spare pair planted beside it.
  const skiSign = mergeGeometries([
    block(PALETTE.brick, 0.14, 1.9, 0.14, 0, 0.95, 0),
    block(PALETTE.snowLight, 0.95, 0.65, 0.08, 0, 1.85, 0),
    block(PALETTE.accent, 0.08, 0.6, 0.12, -0.14, 1.85, 0, 0.0),
    block(PALETTE.accent, 0.08, 0.6, 0.12, 0.14, 1.85, 0, 0.0),
    block(PALETTE.deepShadow, 0.66, 0.06, 0.12, 0, 1.69, 0),
    block(PALETTE.snowLight, 1.02, 0.1, 0.16, 0, 2.23, 0),
    block(PALETTE.accent, 0.09, 1.7, 0.03, -0.95, 0.85, 0.06, 0.12),
    block(PALETTE.accent, 0.09, 1.7, 0.03, -0.75, 0.85, 0.06, 0.12),
  ]);
  const skiSigns = new THREE.InstancedMesh(skiSign, solid, SKI_SPOTS.length);
  skiSigns.name = "activity-ski-signs";
  skiSigns.frustumCulled = false;
  skiSigns.count = 0;
  skiSigns.visible = false;
  root.add(skiSigns);

  const gear = createSkiGear();
  root.add(gear.mesh);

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
    sync({ winter, player, held, facing, sled: riding, snow, reducedMotion, time, ski = null, skiSpray = 0, skiGear = null, remoteBalls = [], remotePuffs = [] }) {
      root.visible = winter;
      if (!winter) return;

      let skiShown = 0;
      for (const spot of SKI_SPOTS) {
        const at = skiSignPosition(spot);
        if (Math.hypot(at.x - player.x, at.z - player.z) > SKI_SIGN_RANGE) continue;
        dummy.position.set(at.x, collision.terrainHeight(at.x, at.z), at.z);
        dummy.rotation.set(0, -spot.yaw, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        skiSigns.setMatrixAt(skiShown++, dummy.matrix);
      }
      skiSigns.count = skiShown;
      skiSigns.visible = skiShown > 0;
      skiSigns.instanceMatrix.needsUpdate = true;

      gear.mesh.visible = skiGear !== null;
      if (skiGear) gear.update(skiGear);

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
      if (ski && skiSpray > 0 && !reducedMotion) {
        // Snow kicked up behind the edges: more to the outside of a carve, a plume when braking.
        const lean = ski.edge;
        for (let i = 0; i < SKI_SPRAY; i++) {
          const t = (time * 2.6 + i / SKI_SPRAY) % 1;
          const side = (i % 2 ? 1 : -1) * 0.25 + lean * 0.5 * t + (i % 2 ? 1 : -1) * t * 0.5 * skiSpray;
          const back = 0.4 + t * 1.6;
          flake(
            player.x - Math.sin(facing) * back + Math.cos(facing) * side,
            player.y + 0.08 + Math.sin(t * Math.PI) * (0.18 + 0.4 * skiSpray),
            player.z + Math.cos(facing) * back + Math.sin(facing) * side,
            (1 - t) * (0.35 + skiSpray) * 0.9,
          );
        }
      }
      if (held && snow.hand !== "empty") {
        // In the mitt (or between both of them), growing while it is packed.
        const grown = snow.hand === "packing" ? Math.min(1, snow.packed / SNOWBALL.packSeconds) : 1;
        flake(held.x, held.y + 0.04, held.z, 0.4 + grown * 0.8);
      }
      for (const ball of [...snow.balls, ...remoteBalls]) flake(ball.position.x, ball.position.y, ball.position.z, 1.2 * ballScale(ball.power));
      for (const puff of [...snow.puffs, ...remotePuffs]) {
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
