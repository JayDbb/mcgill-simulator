/** Rain on the ground (FEAT-204.1): everything darkens, and patches take a sheen of the sky. */
import * as THREE from "three";

export interface WetUniforms {
  uWet: { value: number };
  /** Light the wet patches give back: a share of the sky's haze. */
  uSheen: { value: THREE.Color };
}

/** Albedo lost to a soaked surface. Paths and lawns lose the same share, so they stay apart. */
export const WET_DARKENING = 0.34;

const DECLARATIONS = /* glsl */ `
uniform float uWet;
uniform vec3 uSheen;
varying vec2 vWetAt;
float wetNoise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = fract(sin(dot(cell, vec2(41.3, 289.1))) * 43758.5453);
  float b = fract(sin(dot(cell + vec2(1.0, 0.0), vec2(41.3, 289.1))) * 43758.5453);
  float c = fract(sin(dot(cell + vec2(0.0, 1.0), vec2(41.3, 289.1))) * 43758.5453);
  float d = fract(sin(dot(cell + vec2(1.0, 1.0), vec2(41.3, 289.1))) * 43758.5453);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

/** Adds the wet response to a Lambert material, after whatever it already patches. */
export function wettable(material: THREE.MeshLambertMaterial, uniforms: WetUniforms): void {
  const before = material.onBeforeCompile.bind(material);
  const beforeKey = material.customProgramCacheKey.bind(material);
  const key = beforeKey();
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vWetAt;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWetAt = (modelMatrix * vec4(transformed, 1.0)).xz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${DECLARATIONS}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
diffuseColor.rgb *= 1.0 - ${WET_DARKENING.toFixed(2)} * uWet;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
if (uWet > 0.0) {
  // Puddles a few metres across, with a thinner film everywhere else.
  float pool = smoothstep(0.52, 0.66, wetNoise(vWetAt / 2.6) * 0.7 + wetNoise(vWetAt / 0.9) * 0.3);
  totalEmissiveRadiance += uSheen * uWet * (0.02 + 0.075 * pool);
}`);
  };
  material.customProgramCacheKey = () => `${key}|wet`;
}
