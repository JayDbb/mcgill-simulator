/** Draws the clean strips rolled snowballs leave in the snow. Cosmetic only: one draw call while any is left. */
import * as THREE from "three";
import { environmentOf } from "../render/environment.ts";
import type { LayerFactory } from "../render/layer.ts";
import { sampleTerrain } from "../world/terrain.ts";
import { ROLL_TRAIL, rollTrailOf } from "./rollTrail.ts";

/** Bare, damp ground showing through the snow, in linear light. */
const GROUND = [0.045, 0.05, 0.06] as const;

export const snowRollTrail: LayerFactory = ({ scene, world }) => {
  const trail = rollTrailOf(scene);
  const positions = new Float32Array(ROLL_TRAIL.count * 12);
  const colors = new Float32Array(ROLL_TRAIL.count * 16);
  const index: number[] = [];
  for (let i = 0; i < ROLL_TRAIL.count; i++) index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  const color = new THREE.BufferAttribute(colors, 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", color);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -40,
  }));
  mesh.name = "snow-roll-trail";
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  return {
    update() {
      // No snow, no strip: the ground it showed is the ground again.
      if (environmentOf(scene).snowCover === 0) trail.clear();
      trail.segments.forEach((segment, i) => {
        const { ax, az, bx, bz, age, width } = segment;
        const length = Math.hypot(bx - ax, bz - az) || 1;
        const sx = (-(bz - az) / length) * (width / 2);
        const sz = ((bx - ax) / length) * (width / 2);
        const alpha = 0.85 * Math.min(1, 2 * (1 - age / ROLL_TRAIL.life));
        [[ax + sx, az + sz], [bx + sx, bz + sz], [bx - sx, bz - sz], [ax - sx, az - sz]].forEach(([x, z], k) => {
          positions.set([x!, sampleTerrain(world.terrain, x!, z!) + 0.014, z!], (i * 4 + k) * 3);
          colors.set([GROUND[0], GROUND[1], GROUND[2], alpha], (i * 4 + k) * 4);
        });
      });
      geometry.setDrawRange(0, trail.segments.length * 6);
      mesh.visible = trail.segments.length > 0;
      position.needsUpdate = true;
      color.needsUpdate = true;
    },
  };
};
