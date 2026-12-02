/**
 * Draws the snow fight opponents, the piles they and the player sit in when knocked out, and the opponents'
 * snowballs and puffs. Three instanced meshes, each hidden (no draw call) when it has nothing to show, so
 * nothing is drawn while the mode is off.
 */
import * as THREE from "three";
import { SNOWBALL, type SnowballState } from "../activities/snowball.ts";
import { PALETTE } from "../render/tokens.ts";
import type { Opponent } from "./opponents.ts";

const MAX_FIGURES = 8;
const MAX_PILES = 10;
const MAX_FLAKES = SNOWBALL.maxInFlight * 2 + SNOWBALL.maxPuffs * 9 + 4;
const COAT = [new THREE.Color("#4a5d73"), new THREE.Color("#7a4a4a"), new THREE.Color("#3f6b5a"), new THREE.Color("#7a6a3a"), new THREE.Color("#5b4a7a")];
const SNOW = new THREE.Color(PALETTE.snowLight);

export interface FightFrame {
  opponents: readonly Opponent[];
  enemy: SnowballState;
  /** The player's pile, when snowed under: feet position. */
  playerPile: { x: number; y: number; z: number } | null;
  reducedMotion: boolean;
  time: number;
}

export interface FightView {
  root: THREE.Group;
  sync(frame: FightFrame): void;
  dispose(): void;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  for (const part of parts) {
    const pos = part.getAttribute("position");
    const nor = part.getAttribute("normal");
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nor.getX(i), nor.getY(i), nor.getZ(i));
    }
    part.dispose();
  }
  merged.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  merged.computeBoundingSphere();
  return merged;
}

function figure(): THREE.BufferGeometry {
  const body = new THREE.CapsuleGeometry(0.24, 0.7, 2, 6);
  body.translate(0, 0.85, 0);
  const head = new THREE.SphereGeometry(0.18, 6, 4);
  head.translate(0, 1.55, 0);
  // A woolly hat and a snowball held up in the throwing arm make the fighter read at a distance.
  const hat = new THREE.ConeGeometry(0.2, 0.28, 6);
  hat.translate(0, 1.82, 0);
  const arm = new THREE.BoxGeometry(0.12, 0.12, 0.45);
  arm.translate(0.3, 1.3, -0.2);
  return merge([body, head, hat, arm]);
}

export function createFightView(): FightView {
  const root = new THREE.Group();
  root.name = "snow-fight";
  const dummy = new THREE.Object3D();
  const instanced = (name: string, geometry: THREE.BufferGeometry, material: THREE.Material, max: number, colors: boolean): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geometry, material, max);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (colors) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    root.add(mesh);
    return mesh;
  };
  const figureGeo = figure();
  const figures = instanced("snow-fight-opponents", figureGeo, new THREE.MeshLambertMaterial({ color: "#ffffff", flatShading: true }), MAX_FIGURES, true);
  const pileGeo = new THREE.IcosahedronGeometry(0.7, 1);
  const piles = instanced("snow-fight-piles", pileGeo, new THREE.MeshLambertMaterial({ color: PALETTE.snowLight, emissive: PALETTE.snowShade, emissiveIntensity: 0.3, flatShading: true }), MAX_PILES, false);
  const flakeGeo = new THREE.IcosahedronGeometry(SNOWBALL.radius, 0);
  const flakes = instanced("snow-fight-snow", flakeGeo, new THREE.MeshLambertMaterial({ color: PALETTE.snowLight, emissive: PALETTE.snowShade, emissiveIntensity: 0.35, flatShading: true }), MAX_FLAKES, false);
  const tint = new THREE.Color();

  return {
    root,
    sync({ opponents, enemy, playerPile, reducedMotion, time }) {
      let f = 0;
      let p = 0;
      for (let i = 0; i < opponents.length && f < MAX_FIGURES; i++) {
        const o = opponents[i]!;
        if (o.mode === "down") {
          if (p < MAX_PILES) {
            dummy.position.set(o.x, o.y + 0.2, o.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 0.55, 1);
            dummy.updateMatrix();
            piles.setMatrixAt(p++, dummy.matrix);
          }
          continue;
        }
        // A throwing fighter leans back a little in the wind-up (still with reduced motion).
        const lean = o.mode === "windup" && !reducedMotion ? -0.35 * Math.min(1, o.windup / 0.4) : 0;
        dummy.position.set(o.x, o.y + (reducedMotion ? 0 : Math.abs(Math.sin(time * 4 + i)) * 0.02), o.z);
        dummy.rotation.set(lean, -o.yaw, 0, "YXZ");
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        figures.setMatrixAt(f, dummy.matrix);
        tint.copy(COAT[i % COAT.length]!).lerp(SNOW, Math.min(0.85, o.snow));
        figures.setColorAt(f, tint);
        f++;
      }
      if (playerPile && p < MAX_PILES) {
        dummy.position.set(playerPile.x, playerPile.y + 0.2, playerPile.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1.15, 0.6, 1.15);
        dummy.updateMatrix();
        piles.setMatrixAt(p++, dummy.matrix);
      }
      figures.count = f;
      figures.visible = f > 0;
      figures.instanceMatrix.needsUpdate = true;
      if (figures.instanceColor) figures.instanceColor.needsUpdate = true;
      piles.count = p;
      piles.visible = p > 0;
      piles.instanceMatrix.needsUpdate = true;

      let n = 0;
      const flake = (x: number, y: number, z: number, scale: number): void => {
        if (n >= MAX_FLAKES) return;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        flakes.setMatrixAt(n++, dummy.matrix);
      };
      for (const ball of enemy.balls) flake(ball.position.x, ball.position.y, ball.position.z, 1.2);
      for (const puff of enemy.puffs) {
        const t = puff.age / SNOWBALL.puffSeconds;
        const { x, y, z } = puff.position;
        if (reducedMotion) {
          flake(x, y + 0.05, z, 2.4 * (1 - t));
          continue;
        }
        for (let i = 0; i < 9; i++) {
          const angle = i * 2.4;
          const spread = (0.15 + (i % 3) * 0.12) * Math.sqrt(t) * 2;
          flake(x + Math.cos(angle) * spread, y + 0.05 + (i % 4) * 0.12 * Math.sin(t * Math.PI), z + Math.sin(angle) * spread, (1 - t * t) * (2 - (i % 3) * 0.4));
        }
      }
      flakes.count = n;
      flakes.visible = n > 0;
      flakes.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      figureGeo.dispose();
      pileGeo.dispose();
      flakeGeo.dispose();
      for (const mesh of [figures, piles, flakes]) (mesh.material as THREE.Material).dispose();
      root.remove(figures, piles, flakes);
    },
  };
}
