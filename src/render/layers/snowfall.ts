/**
 * ART-104.3: light falling snow in a box that travels with the camera. Cosmetic only. It is hidden
 * while reduced motion is on; that setting starts from `prefers-reduced-motion` (ui/displaySettings).
 */
import * as THREE from "three";
import { environmentOf } from "../environment.ts";
import type { LayerFactory } from "../layer.ts";
import { PALETTE } from "../tokens.ts";

export const SNOWFALL = { flakes: 1800, box: [44, 22, 44] as const, fall: 0.9, drift: 0.35 } as const;

/** The app puts this class on <html> from the Reduced motion setting. */
export const reducedMotion = (root: { classList: { contains(name: string): boolean } }): boolean =>
  root.classList.contains("reduced-motion");

export const snowfall: LayerFactory = ({ renderer, scene }) => {
  const seeds = new Float32Array(SNOWFALL.flakes * 3);
  // A fixed low-discrepancy sequence, so screenshots repeat.
  const steps = [0.8191725134, 0.6710436067, 0.5497004779];
  for (let i = 0; i < seeds.length; i++) seeds[i] = (0.5 + Math.floor(i / 3) * steps[i % 3]!) % 1;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  const uniforms = {
    time: { value: 0 },
    box: { value: new THREE.Vector3(...SNOWFALL.box) },
    viewHeight: { value: 720 },
    tint: { value: new THREE.Color(PALETTE.snowLight) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
uniform float time, viewHeight;
uniform vec3 box;
varying float vAlpha;
void main() {
  float speed = ${SNOWFALL.fall.toFixed(2)} * (0.7 + 0.6 * fract(position.x * 7.31 + position.z * 3.17));
  vec3 p = position * box;
  p.y -= time * speed;
  p.x += time * ${SNOWFALL.drift.toFixed(2)} + 0.35 * sin(time * 0.8 + position.y * 40.0);
  p.z += 0.35 * cos(time * 0.6 + position.x * 40.0);
  // Wrap into the box around the camera.
  p = mod(p - cameraPosition + box * 0.5, box) + cameraPosition - box * 0.5;
  vec4 view = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  float away = -view.z;
  // About 3.5 cm across (the big ones 2.8 times that), kept between one and a few pixels at whatever size is being drawn.
  // About one flake in eight is a big soft one that falls faster and reads as near the lens: depth.
  float big = step(0.875, fract(position.x * 91.7 + position.y * 13.3 + position.z * 57.1));
  gl_PointSize = clamp((1.0 + 1.8 * big) * 0.035 * projectionMatrix[1][1] * viewHeight * 0.5 / away, 1.0, max(1.0, viewHeight / (180.0 - 70.0 * big)));
  vAlpha = (0.85 - 0.25 * big) * smoothstep(0.7, 2.0, away) * (1.0 - smoothstep(14.0, 22.0, away));
}`,
    fragmentShader: `
uniform vec3 tint;
varying float vAlpha;
void main() {
  gl_FragColor = vec4(tint, vAlpha);
  #include <colorspace_fragment>
}`,
  });
  const points = new THREE.Points(geometry, material);
  points.name = "snowfall";
  points.frustumCulled = false;
  const size = new THREE.Vector2();
  points.onBeforeRender = () => {
    const target = renderer.getRenderTarget();
    uniforms.viewHeight.value = target ? target.height : renderer.getDrawingBufferSize(size).y;
  };
  scene.add(points);
  return {
    setQuality(profile) {
      geometry.setDrawRange(0, Math.round(SNOWFALL.flakes * profile.snowShare));
    },
    update({ elapsed }) {
      uniforms.time.value = elapsed;
      points.visible = environmentOf(scene).precipitation === "snow" && !reducedMotion(document.documentElement);
    },
  };
};
