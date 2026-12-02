/**
 * Snow over the Percival Molson Stadium field: the track, the yard lines and the centre ring are flat
 * decals in the landmark mesh, thinner than the roof snow's minimum height, so in winter they showed
 * through the ground layer's snow as a bright red track and white lines on a white field. This lays
 * one flat pale sheet over the whole track and turf, shown only while snow covers the ground (the
 * same switch as the barrier and roof snow). Cosmetic: no collision, the player walks on the ground.
 *
 * The sheet lies a hand above the decals, at the height the landmark drew them (a point three
 * quarters of the way up the sampled ground over the pitch, plus 0.08 m; see `field` in molson.ts).
 */
import * as THREE from "three";
import { environmentOf } from "../environment.ts";
import { MOLSON_AXIS, MOLSON_CENTRE } from "../landmarks/athleticsFrame.ts";
import { roundedRect, TRACK_WIDTH, TURF_HALF } from "../landmarks/molson.ts";
import type { LayerFactory } from "../layer.ts";
import { SNOW_GLOW } from "./ground/terrainMaterial.ts";

const LIFT = 0.2;

export const stadiumSnow: LayerFactory = ({ scene, collision }) => {
  const length = Math.hypot(...MOLSON_AXIS);
  const [ax, az] = [MOLSON_AXIS[0] / length, MOLSON_AXIS[1] / length];
  const world = (s: number, d: number): [number, number] => [MOLSON_CENTRE[0] + s * ax - d * az, MOLSON_CENTRE[1] + s * az + d * ax];
  const heights: number[] = [];
  for (let s = -30; s <= 30; s += 6) {
    for (let d = -TURF_HALF.d; d <= TURF_HALF.d; d += 7) heights.push(collision.terrainHeight(...world(s, d)));
  }
  const y = heights.sort((p, q) => p - q)[Math.floor(heights.length * 0.75)]! + 0.08 + LIFT;
  const margin = 0.4;
  const outline = roundedRect(0, 0, TURF_HALF.s + TRACK_WIDTH + margin, TURF_HALF.d + TRACK_WIDTH + margin, TURF_HALF.corner + TRACK_WIDTH + margin);
  // Convex, so a fan from the middle covers it.
  const positions: number[] = [];
  const middle = world(0, 0);
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    const [pa, pb] = [world(a[0], a[1]), world(b[0], b[1])];
    positions.push(middle[0], y, middle[1], pb[0], y, pb[1], pa[0], y, pa[1]);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const sheet = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: "#d8e1f2", emissive: SNOW_GLOW, side: THREE.DoubleSide }));
  sheet.name = "stadium-snow";
  sheet.receiveShadow = true;
  scene.add(sheet);
  return {
    update() {
      sheet.visible = environmentOf(scene).snowCover >= 1;
    },
  };
};
