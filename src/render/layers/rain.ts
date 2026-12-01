/**
 * Rain (FEAT-204.1): short slanted streaks in a box that travels with the camera, one draw call.
 * Cosmetic only. Like the snowfall it is hidden while reduced motion is on; the grey sky and
 * wet ground still show the weather.
 */
import * as THREE from "three";
import { environmentOf } from "../environment.ts";
import type { LayerFactory } from "../layer.ts";
import { reducedMotion } from "./snowfall.ts";

export const RAIN = { drops: 2600, box: [34, 18, 34] as const, fall: 11, slant: 1.6, length: 0.42 } as const;

/** Two ends per drop: [seed x, seed y, seed z] and which end. A fixed sequence, so frames repeat. */
export function rainSeeds(): { seeds: Float32Array; ends: Float32Array } {
  const seeds = new Float32Array(RAIN.drops * 6);
  const ends = new Float32Array(RAIN.drops * 2);
  const steps = [0.8191725134, 0.6710436067, 0.5497004779];
  for (let drop = 0; drop < RAIN.drops; drop++) {
    for (let axis = 0; axis < 3; axis++) {
      const value = (0.5 + drop * steps[axis]!) % 1;
      seeds[drop * 6 + axis] = value;
      seeds[drop * 6 + 3 + axis] = value;
    }
    ends[drop * 2 + 1] = 1;
  }
  return { seeds, ends };
}

export const rain: LayerFactory = ({ scene }) => {
  const { seeds, ends } = rainSeeds();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  geometry.setAttribute("end", new THREE.BufferAttribute(ends, 1));
  const uniforms = {
    time: { value: 0 },
    box: { value: new THREE.Vector3(...RAIN.box) },
    tint: { value: new THREE.Color("#b9c8e6") },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
attribute float end;
uniform float time;
uniform vec3 box;
varying float vAlpha;
void main() {
  float speed = ${RAIN.fall.toFixed(1)} * (0.85 + 0.3 * fract(position.x * 7.31 + position.z * 3.17));
  vec3 velocity = vec3(${RAIN.slant.toFixed(1)}, -speed, ${(RAIN.slant * 0.4).toFixed(2)});
  vec3 p = position * box + velocity * time;
  // Wrap into the box around the camera, then draw the tail back along the fall.
  p = mod(p - cameraPosition + box * 0.5, box) + cameraPosition - box * 0.5;
  p -= normalize(velocity) * ${RAIN.length.toFixed(2)} * end;
  vec4 view = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  float away = -view.z;
  vAlpha = 0.42 * (1.0 - 0.75 * end) * smoothstep(0.8, 2.5, away) * (1.0 - smoothstep(10.0, 17.0, away));
}`,
    fragmentShader: `
uniform vec3 tint;
varying float vAlpha;
void main() {
  gl_FragColor = vec4(tint, vAlpha);
  #include <colorspace_fragment>
}`,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.name = "rain";
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);
  let time = 0;
  return {
    update({ dt }) {
      const environment = environmentOf(scene);
      lines.visible = environment.precipitation === "rain" && !reducedMotion(document.documentElement);
      if (!lines.visible) return;
      time += dt;
      uniforms.time.value = time;
      uniforms.tint.value.set(environment.time === "night" ? "#6a7aa4" : "#b9c8e6");
    },
  };
};
