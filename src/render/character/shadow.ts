/**
 * ART-109.4: a soft contact shadow under the player. Each point rests on the walkable surface
 * below it, so it bends over slopes, and it shrinks and fades as the player rises. One draw call.
 */
import * as THREE from "three";
import type { Vec3, WorldCollision } from "../../world/types.ts";
import { LIFT } from "../layers/ground/build.ts";
import { PALETTE } from "../tokens.ts";

export const SHADOW = {
  sides: 16,
  /** Radius and opacity of each ring, from the middle out. */
  rings: [[0.24, 0.62], [0.34, 0.4], [0.52, 0]],
  centre: 0.68,
  /** At this height above the ground the shadow is gone. */
  fadeHeight: 3,
  /** Above the highest painted paving. */
  lift: LIFT.paint + 0.01,
  /** Further than this from the middle's height is another level, such as a ledge or a drop. */
  maxStep: 0.25,
} as const;

/** 1 on the ground, falling to 0 at `fadeHeight`. */
export function shadowStrength(height: number): number {
  return Math.max(0, 1 - Math.max(0, height) / SHADOW.fadeHeight);
}

export interface ContactShadow {
  mesh: THREE.Mesh;
  /** `heading` is the parent's rotation about y; the shadow is a child of the avatar. */
  update(feet: Vec3, heading: number): void;
}

export function createContactShadow(collision: WorldCollision): ContactShadow {
  const { sides, rings } = SHADOW;
  const count = 1 + sides * rings.length;
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const index: number[] = [];
  const at = (ring: number, side: number): number => 1 + ring * sides + (side % sides);
  for (let side = 0; side < sides; side++) {
    index.push(0, at(0, side + 1), at(0, side));
    for (let ring = 0; ring + 1 < rings.length; ring++) {
      index.push(at(ring, side), at(ring, side + 1), at(ring + 1, side));
      index.push(at(ring, side + 1), at(ring + 1, side + 1), at(ring + 1, side));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setAttribute("color", colors);
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    // Every triangle faces up. A two-sided transparent mesh would cost a second draw call.
    vertexColors: true, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -48,
  }));
  mesh.name = "contact-shadow";
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  const tint = new THREE.Color(PALETTE.deepShadow);

  return {
    mesh,
    update(feet, heading) {
      const ground = collision.surfaceHeight(feet.x, feet.z, feet.y);
      const strength = shadowStrength(feet.y - ground);
      const size = 0.6 + 0.4 * strength;
      const sin = Math.sin(heading);
      const cos = Math.cos(heading);
      positions.setXYZ(0, 0, ground - feet.y + SHADOW.lift, 0);
      colors.setXYZW(0, tint.r, tint.g, tint.b, SHADOW.centre * strength);
      rings.forEach(([radius, alpha], ring) => {
        for (let side = 0; side < sides; side++) {
          const angle = (side / sides) * Math.PI * 2;
          const x = Math.cos(angle) * radius * size;
          const z = Math.sin(angle) * radius * size;
          const height = collision.surfaceHeight(feet.x + x * cos + z * sin, feet.z - x * sin + z * cos, feet.y);
          const y = Math.abs(height - ground) > SHADOW.maxStep ? ground : height;
          positions.setXYZ(at(ring, side), x, y - feet.y + SHADOW.lift, z);
          colors.setXYZW(at(ring, side), tint.r, tint.g, tint.b, alpha * strength);
        }
      });
      positions.needsUpdate = true;
      colors.needsUpdate = true;
    },
  };
}
