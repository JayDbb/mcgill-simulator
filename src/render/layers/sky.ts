/**
 * Winter blue-hour sky and atmosphere (ART-103): gradient with a low sun glow, drifting
 * pixel clouds, haze matched to the horizon, and the distant backdrop. Two draw calls.
 * All of it is procedural and original; see skyBackdrop.ts on what the backdrop is not.
 */
import * as THREE from "three";
import { sampleTerrain } from "../../world/terrain.ts";
import type { LayerFactory } from "../layer.ts";
import { PALETTE } from "../tokens.ts";
import { backdrop } from "./skyBackdrop.ts";
import { CLOUD_MAP, cloudMap } from "./skyClouds.ts";

/**
 * Where the winter sun sets, roughly west-south-west. Bearing is clockwise from north.
 * An art choice, not an ephemeris calculation.
 */
export const SUN = { bearing: 242, glowElevation: 2.5, lightElevation: 24 } as const;

/**
 * Linear fog. Its colour is exactly the sky's colour at and below the horizon, so distant
 * geometry fades into the sky. It reaches further than the base haze to keep depth layers.
 */
export const HAZE = { color: PALETTE.skyHorizon, near: 150, far: 1050 } as const;

export function skyDirection(bearing: number, elevation: number): THREE.Vector3 {
  const b = THREE.MathUtils.degToRad(bearing);
  const e = THREE.MathUtils.degToRad(elevation);
  return new THREE.Vector3(Math.sin(b) * Math.cos(e), Math.sin(e), -Math.cos(b) * Math.cos(e));
}

/** Turns of the sky per second: one full turn takes half an hour. */
const DRIFT = 1 / 1800;

const vertexShader = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  // Rotation only, so the sky stays infinitely far away.
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = clip.xyww;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uHaze;
uniform vec3 uLow;
uniform vec3 uMid;
uniform vec3 uHigh;
uniform vec3 uTop;
uniform vec3 uGlow;
uniform vec3 uEmber;
uniform vec3 uSunDisc;
uniform vec3 uCloudShade;
uniform vec3 uCloudBody;
uniform vec3 uCloudLit;
uniform vec3 uSun;
uniform sampler2D uClouds;
uniform float uMaxElevation;
uniform float uDrift;
varying vec3 vDirection;

void main() {
  vec3 d = normalize(vDirection);
  float h = max(d.y, 0.0);
  // The horizon stop is the fog colour; every other term fades out before reaching it.
  vec3 color = mix(uHaze, uLow, smoothstep(0.0, 0.14, h));
  color = mix(color, uMid, smoothstep(0.1, 0.3, h));
  color = mix(color, uHigh, smoothstep(0.26, 0.48, h));
  color = mix(color, uTop, smoothstep(0.44, 0.8, h));

  float facing = dot(normalize(d.xz + vec2(1e-5)), normalize(uSun.xz)) * 0.5 + 0.5;
  float lift = smoothstep(0.004, 0.05, h);
  float band = lift * exp(-max(h - 0.05, 0.0) * 9.0);
  // A wide dusty-rose wash on the sunset side, and a tighter amber core around the sun.
  color = mix(color, uEmber, band * pow(facing, 3.0) * 0.7);
  float near = max(dot(d, uSun), 0.0);
  color = mix(color, uGlow, lift * (pow(near, 24.0) * 0.75 + pow(near, 240.0) * 0.2));
  color = mix(color, uSunDisc, smoothstep(0.99988, 0.99993, near) * lift);

  float elevation = asin(clamp(d.y, -1.0, 1.0));
  if (elevation > 0.0 && elevation < uMaxElevation) {
    float u = atan(d.x, -d.z) / 6.28318530718 + uDrift;
    vec4 cloud = texture2D(uClouds, vec2(u, elevation / uMaxElevation));
    if (cloud.r > 0.25) {
      float dense = step(0.75, cloud.r);
      vec3 shade = mix(uCloudBody, uCloudShade, dense);
      // Undersides catch the sunset: rose near the sun, pale blue away from it.
      vec3 lit = mix(uCloudLit, uGlow, pow(facing, 5.0) * 0.75);
      shade = mix(shade, lit, step(0.5, cloud.g) * (0.22 + 0.4 * facing * facing));
      float cover = mix(0.4, 0.74, dense) * smoothstep(0.015, 0.11, h);
      color = mix(color, shade, cover);
    }
  }

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

function skyDome(): { mesh: THREE.Mesh; drift: THREE.IUniform<number> } {
  const clouds = new THREE.DataTexture(cloudMap(), CLOUD_MAP.width, CLOUD_MAP.height, THREE.RGBAFormat);
  clouds.wrapS = THREE.RepeatWrapping;
  clouds.magFilter = THREE.NearestFilter;
  clouds.minFilter = THREE.NearestFilter;
  clouds.needsUpdate = true;
  const color = (hex: string): THREE.IUniform<THREE.Color> => ({ value: new THREE.Color(hex) });
  const drift = { value: 0 };
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uHaze: color(HAZE.color),
      uLow: color("#6673ab"),
      uMid: color("#47548c"),
      uHigh: color("#2c3866"),
      uTop: color(PALETTE.skyTop),
      uGlow: color("#f0a07e"),
      uEmber: color("#a87ea6"),
      uSunDisc: color("#ffdca8"),
      uCloudShade: color("#39436f"),
      uCloudBody: color("#5b689d"),
      uCloudLit: color("#919fcd"),
      uSun: { value: skyDirection(SUN.bearing, SUN.glowElevation) },
      uClouds: { value: clouds },
      uMaxElevation: { value: CLOUD_MAP.maxElevation },
      uDrift: drift,
    },
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), material);
  mesh.name = "sky";
  // Drawn before everything else, so the scene paints over it.
  mesh.renderOrder = -1000;
  mesh.frustumCulled = false;
  return { mesh, drift };
}

export const sky: LayerFactory = ({ scene, world }) => {
  const haze = new THREE.Color(HAZE.color);
  scene.background = haze;
  scene.fog = new THREE.Fog(haze, HAZE.near, HAZE.far);
  // Key light from the same side as the glow, a little higher so the ground stays readable.
  scene.getObjectByName("sun")?.position.copy(skyDirection(SUN.bearing, SUN.lightElevation));

  const dome = skyDome();
  scene.add(dome.mesh);

  const { minX, minZ, cellSize, cols, rows } = world.terrain;
  const data = backdrop({
    rect: { minX, minZ, maxX: minX + (cols - 1) * cellSize, maxZ: minZ + (rows - 1) * cellSize },
    edgeHeight: (x, z) => sampleTerrain(world.terrain, x, z),
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(data.positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(data.colors, 3));
  geometry.computeBoundingSphere();
  const scenery = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
  );
  scenery.name = "backdrop";
  scene.add(scenery);

  // Clouds hold still when the player asked for reduced motion.
  const still = (): boolean =>
    typeof document !== "undefined" && document.documentElement.classList.contains("reduced-motion");
  let drift = 0;
  return {
    update({ dt }) {
      if (still()) return;
      drift = (drift + dt * DRIFT) % 1;
      dome.drift.value = drift;
    },
  };
};
