/**
 * Snow over the sports fields: the Percival Molson Stadium track and turf, the McGill tennis courts,
 * Forbes Field and the Rutherford pitch. Their lines and surfaces are flat decals in the landmark mesh
 * (`KIND.bare`, so the roof snow skips them) thinner than the ground layer's minimum, so in winter they
 * showed through as a bright red track, white lines and bright green turf on a white campus. This lays
 * one flat pale sheet over each, all in one mesh (one draw call, the one the stadium sheet already
 * used), shown only while snow covers the ground (the same switch as the barrier and roof snow).
 * The tennis courts keep their lines as a faint, slightly darker tint, so the block still reads as
 * courts. Cosmetic: no collision, the player walks on the ground.
 *
 * Each sheet lies a hand above its decals, at the height the landmark drew them: the stadium a point
 * three quarters of the way up the sampled ground over the pitch (`field` in molson.ts); the tennis
 * block and the two pitches at the highest ground under them (tennisCourts.ts, rutherford.ts).
 */
import * as THREE from "three";
import { blockLayout, COURT, courtPlaces } from "../../activities/tennis/court.ts";
import { pointInRings } from "../../core/geometry2d.ts";
import { sampleTerrain } from "../../world/terrain.ts";
import { environmentOf } from "../environment.ts";
import { MOLSON_AXIS, MOLSON_CENTRE } from "../landmarks/athleticsFrame.ts";
import { FORBES_FIELD_ID } from "../landmarks/forbes.ts";
import { roundedRect, TRACK_WIDTH, TURF_HALF } from "../landmarks/molson.ts";
import { RUTHERFORD_PITCH_ID } from "../landmarks/rutherford.ts";
import type { LayerFactory } from "../layer.ts";
import { SNOW_GLOW } from "./ground/terrainMaterial.ts";

const LIFT = 0.2;
const SNOW = new THREE.Color("#d8e1f2");
/** The tennis lines under the snow: a little darker and bluer than the sheet. */
const FAINT = new THREE.Color("#b9c6de");
type Pt = readonly [number, number];

export const sportsSnow: LayerFactory = ({ scene, collision, world }) => {
  const positions: number[] = [];
  const colors: number[] = [];
  const triangle = (a: Pt, b: Pt, c: Pt, y: number, color: THREE.Color): void => {
    // Wound so the face looks up: the sheet is lit as a floor from above.
    const up = (c[0] - a[0]) * (b[1] - a[1]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
    for (const [x, z] of up ? [a, b, c] : [a, c, b]) {
      positions.push(x, y, z);
      colors.push(color.r, color.g, color.b);
    }
  };
  const polygon = (ring: readonly Pt[], y: number): void => {
    const contour = ring.map(([x, z]) => new THREE.Vector2(x, z));
    for (const t of THREE.ShapeUtils.triangulateShape(contour, [])) triangle(ring[t[0]!]!, ring[t[1]!]!, ring[t[2]!]!, y, SNOW);
  };
  const strip = (from: Pt, to: Pt, half: number, y: number): void => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [nx, nz] = [(-(to[1] - from[1]) / length) * half, ((to[0] - from[0]) / length) * half];
    const [a, b, c, d]: [Pt, Pt, Pt, Pt] = [[from[0] - nx, from[1] - nz], [to[0] - nx, to[1] - nz], [to[0] + nx, to[1] + nz], [from[0] + nx, from[1] + nz]];
    triangle(a, b, c, y, FAINT);
    triangle(a, c, d, y, FAINT);
  };

  // Percival Molson Stadium: the track and turf.
  {
    const length = Math.hypot(...MOLSON_AXIS);
    const [ax, az] = [MOLSON_AXIS[0] / length, MOLSON_AXIS[1] / length];
    const at = (s: number, d: number): Pt => [MOLSON_CENTRE[0] + s * ax - d * az, MOLSON_CENTRE[1] + s * az + d * ax];
    const heights: number[] = [];
    for (let s = -30; s <= 30; s += 6) {
      for (let d = -TURF_HALF.d; d <= TURF_HALF.d; d += 7) heights.push(collision.terrainHeight(...at(s, d)));
    }
    const y = heights.sort((p, q) => p - q)[Math.floor(heights.length * 0.75)]! + 0.08 + LIFT;
    const margin = 0.4;
    const outline = roundedRect(0, 0, TURF_HALF.s + TRACK_WIDTH + margin, TURF_HALF.d + TRACK_WIDTH + margin, TURF_HALF.corner + TRACK_WIDTH + margin);
    // Convex, so a fan from the middle covers it.
    const middle = at(0, 0);
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length]!;
      triangle(middle, at(b[0], b[1]), at(a[0], a[1]), y, SNOW);
    });
  }

  // Forbes Field and the Rutherford pitch: the turf is drawn at the highest ground under the outline + 0.08.
  for (const id of [FORBES_FIELD_ID, RUTHERFORD_PITCH_ID]) {
    const area = world.areas.find((a) => a.id === id);
    if (!area) continue;
    const ring = area.rings[0]!;
    const points: Pt[] = Array.from({ length: ring.length / 2 }, (_, i) => [ring[i * 2]!, ring[i * 2 + 1]!] as const);
    if (points.length > 1 && points[0]![0] === points.at(-1)![0] && points[0]![1] === points.at(-1)![1]) points.pop();
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
    let high = -Infinity;
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1) {
      for (let z = Math.min(...zs); z <= Math.max(...zs); z += 1) {
        if (pointInRings(x, z, [ring])) high = Math.max(high, sampleTerrain(world.terrain, x, z));
      }
    }
    polygon(points, high + 0.08 + 0.09);
  }

  // The tennis block: a level slab at the highest ground + 0.05, lines drawn up to 0.05 above it.
  {
    const layout = blockLayout();
    const [a, c] = [layout.along, layout.across];
    const corner = (s: number, d: number): Pt => [layout.centre.x + a.x * s + c.x * d, layout.centre.z + a.z * s + c.z * d];
    let high = -Infinity;
    for (let s = -layout.halfAlong; s <= layout.halfAlong; s += 3) {
      for (let d = -layout.halfAcross; d <= layout.halfAcross; d += 3) {
        const [x, z] = corner(s, d);
        high = Math.max(high, sampleTerrain(world.terrain, x, z));
      }
    }
    const y = high + 0.05 + 0.05 + 0.07;
    const [hs, hd] = [layout.halfAlong, layout.halfAcross];
    polygon([corner(-hs, -hd), corner(hs, -hd), corner(hs, hd), corner(-hs, hd)], y);
    const line = COURT.lineWidth;
    for (const place of courtPlaces(layout)) {
      // Court frame: s along the court's length (as `along`), d across it, from the net.
      const [ps, pd] = [(place.x - layout.centre.x) * a.x + (place.z - layout.centre.z) * a.z, (place.x - layout.centre.x) * c.x + (place.z - layout.centre.z) * c.z];
      const sl = (s0: number, d0: number, s1: number, d1: number): void => strip(corner(ps + s0, pd + d0), corner(ps + s1, pd + d1), line, y + 0.01);
      const [hl, hw, sw] = [COURT.halfLength, COURT.halfWidth, COURT.singlesHalfWidth];
      for (const sign of [-1, 1]) {
        sl(sign * hl, -hw, sign * hl, hw);
        sl(-hl, sign * hw, hl, sign * hw);
        sl(-hl, sign * sw, hl, sign * sw);
        sl(sign * COURT.serviceLine, -sw, sign * COURT.serviceLine, sw);
      }
      sl(-COURT.serviceLine, 0, COURT.serviceLine, 0);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const sheet = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: SNOW_GLOW, side: THREE.DoubleSide }));
  sheet.name = "sports-snow";
  sheet.receiveShadow = true;
  scene.add(sheet);
  return {
    update() {
      sheet.visible = environmentOf(scene).snowCover >= 1;
    },
  };
};
