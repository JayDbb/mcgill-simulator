/**
 * Winter blue-hour sky and atmosphere (ART-103): gradient with a low sun glow, drifting
 * pixel clouds, haze matched to the horizon, and the distant backdrop. Two draw calls.
 * Stars, the amount of cloud per weather and the seasonal backdrop colours (FEAT-204.3)
 * come from the scene's environment.
 * All of it is procedural and original; see skyBackdrop.ts on what the backdrop is not.
 */
import * as THREE from "three";
import { sliced } from "../../core/slice.ts";
import { sampleTerrain } from "../../world/terrain.ts";
import { environmentOf, type Environment } from "../environment.ts";
import type { AsyncLayerFactory } from "../layer.ts";
import { PALETTE } from "../tokens.ts";
import { LEVELS } from "./pixelMath.ts";
import { backdropSteps, BACKDROP_PALETTES } from "./skyBackdrop.ts";
import { CLOUD_MAP, cloudMapSteps } from "./skyClouds.ts";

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

/** How far the sky's dither spreads its thresholds (1 is the full Bayer range): less shows as noise, more hides the rings. */
const SKY_DITHER = 0.55;

/** Turns of the sky per second: one full turn takes half an hour. */
const DRIFT = 1 / 1800;

/** Dome colours per time of day. The horizon is not listed: it is always the fog colour. */
const DOME = {
  dusk: {
    uLow: "#6673ab", uMid: "#47548c", uHigh: "#2c3866", uTop: PALETTE.skyTop, uGlow: "#f0a07e",
    uEmber: "#a87ea6", uSunDisc: "#ffdca8", uCloudShade: "#39436f", uCloudBody: "#5b689d", uCloudLit: "#919fcd",
  },
  day: {
    uLow: "#a9c0e4", uMid: "#8caade", uHigh: "#7396d2", uTop: "#5c82c2", uGlow: "#fff1d6",
    uEmber: "#cdd8ea", uSunDisc: "#fff8e8", uCloudShade: "#aebbd4", uCloudBody: "#ced8ea", uCloudLit: "#f4f7fc",
  },
  night: {
    uLow: "#161f3d", uMid: "#111833", uHigh: "#0c1228", uTop: "#080d1f", uGlow: PALETTE.skyTop,
    uEmber: "#222c52", uSunDisc: PALETTE.skyTop, uCloudShade: "#141b36", uCloudBody: "#1d2747", uCloudLit: "#2b375e",
  },
} as const;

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
uniform float uCloudCut;
uniform float uOvercast;
uniform vec3 uSheet;
uniform float uStars;
// Direction heights (y) between which stars fade in.
uniform vec2 uStarFade;
varying vec3 vDirection;

// 4x4 Bayer threshold (0..1) for this art pixel (rows 0 8 2 10 / 12 4 14 6 / 3 11 1 9 / 15 7 13 5). It never changes over time.
float bayer4(vec2 pixel) {
  ivec2 p = ivec2(mod(floor(pixel), 4.0));
  int x0 = p.x & 1, x1 = p.x >> 1, y0 = p.y & 1, y1 = p.y >> 1;
  int v = ((x0 ^ y0) << 3) | (y0 << 2) | ((x1 ^ y1) << 1) | y1;
  return (float(v) + 0.5) / 16.0;
}

float starHash(vec2 cell) {
  return fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
}

// One in about thirty cells of a grid on the dome holds a star a pixel or two wide.
float starLight(vec3 d) {
  const float PER_RADIAN = 60.0;
  float up = asin(clamp(d.y, -1.0, 1.0)) * PER_RADIAN;
  float row = floor(up);
  // Fewer cells towards the zenith, so that they stay about square.
  float cells = max(1.0, floor(6.28318530718 * PER_RADIAN * cos((row + 0.5) / PER_RADIAN)));
  float along = (atan(d.x, -d.z) / 6.28318530718 + 0.5) * cells;
  vec2 cell = vec2(floor(along), row);
  if (starHash(cell) < 0.965) return 0.0;
  vec2 at = 0.25 + 0.5 * vec2(starHash(cell + 17.0), starHash(cell + 31.0));
  vec2 away = abs(vec2(fract(along), fract(up)) - at) / PER_RADIAN;
  return step(max(away.x, away.y), 0.0017) * (0.45 + 0.55 * starHash(cell + 53.0));
}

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
  color = mix(color, uEmber, band * (0.3 + 0.7 * pow(facing, 3.0)) * 0.7);
  float near = max(dot(d, uSun), 0.0);
  color = mix(color, uGlow, lift * (pow(near, 24.0) * 0.75 + pow(near, 240.0) * 0.2));
  color = mix(color, uSunDisc, smoothstep(0.99988, 0.99993, near) * lift);
  // Step the smooth gradient between the same brightness bands the pixel pass uses, but dithered, so the sky
  // reads as pixel-art shading instead of hard concentric rings. Hue is kept, as in bandColor().
  float skyY = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color += floor(skyY * ${LEVELS - 1}.0 + 0.5 + (bayer4(gl_FragCoord.xy) - 0.5) * ${SKY_DITHER.toFixed(2)}) / ${LEVELS - 1}.0 - skyY;
  // Behind the clouds, and faint where the horizon is still bright.
  if (uStars > 0.0 && d.y > 0.0) {
    color = mix(color, vec3(0.86, 0.9, 1.0), starLight(d) * uStars * smoothstep(uStarFade.x, uStarFade.y, d.y));
  }

  float elevation = asin(clamp(d.y, -1.0, 1.0));
  if (elevation > 0.0 && elevation < uMaxElevation) {
    float u = atan(d.x, -d.z) / 6.28318530718 + uDrift;
    vec4 cloud = texture2D(uClouds, vec2(u, elevation / uMaxElevation));
    if (cloud.r > uCloudCut) {
      float dense = step(0.75, cloud.r);
      vec3 shade = mix(uCloudBody, uCloudShade, dense);
      // Undersides catch the sunset: rose near the sun, pale blue away from it.
      vec3 lit = mix(uCloudLit, uGlow, pow(facing, 5.0) * 0.75);
      shade = mix(shade, lit, step(0.5, cloud.g) * (0.22 + 0.4 * facing * facing));
      float cover = mix(0.4, 0.74, dense) * smoothstep(0.015, 0.11, h);
      color = mix(color, shade, cover);
    }
  }

  // Overcast and rain: a grey sheet with slow, soft banding that thins into the haze.
  if (uOvercast > 0.0) {
    float u = atan(d.x, -d.z) / 6.28318530718 + uDrift * 1.7;
    float v = 0.08 + 0.34 * clamp(elevation / uMaxElevation, 0.0, 1.0);
    float band = texture2D(uClouds, vec2(u * 2.0, v)).r;
    // The map wraps only along u and its texels stretch near the zenith, so the banding fades there.
    vec3 sheet = uSheet * (1.0 - 0.16 * smoothstep(0.2, 0.9, h)) * (1.0 - 0.1 * band * (1.0 - smoothstep(0.45, 0.75, h)));
    color = mix(color, mix(uHaze, sheet, smoothstep(0.01, 0.22, h)), uOvercast);
  }

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`;

async function skyDome(): Promise<{ mesh: THREE.Mesh; material: THREE.ShaderMaterial; drift: THREE.IUniform<number> }> {
  const clouds = new THREE.DataTexture(await sliced(cloudMapSteps()), CLOUD_MAP.width, CLOUD_MAP.height, THREE.RGBAFormat);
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
      ...Object.fromEntries(Object.entries(DOME.dusk).map(([name, hex]) => [name, color(hex)])),
      uSun: { value: skyDirection(SUN.bearing, SUN.glowElevation) },
      uClouds: { value: clouds },
      uMaxElevation: { value: CLOUD_MAP.maxElevation },
      uDrift: drift,
      uCloudCut: { value: 0.25 },
      uOvercast: { value: 0 },
      uSheet: color(HAZE.color),
      uStars: { value: 0 },
      uStarFade: { value: new THREE.Vector2(0.12, 0.45) },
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
  return { mesh, material, drift };
}

export const sky: AsyncLayerFactory = async ({ scene, world }) => {
  const haze = new THREE.Color(HAZE.color);
  scene.background = haze;
  scene.fog = new THREE.Fog(haze, HAZE.near, HAZE.far);
  // Key light from the same side as the glow, a little higher so the ground stays readable.
  scene.getObjectByName("sun")?.position.copy(skyDirection(SUN.bearing, SUN.lightElevation));

  const dome = await skyDome();
  scene.add(dome.mesh);

  const { minX, minZ, cellSize, cols, rows } = world.terrain;
  const input = {
    rect: { minX, minZ, maxX: minX + (cols - 1) * cellSize, maxZ: minZ + (rows - 1) * cellSize },
    edgeHeight: (x: number, z: number) => sampleTerrain(world.terrain, x, z),
  };
  const data = await sliced(backdropSteps(input));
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

  /** Repaints the dome for the time, weather and season, with its horizon on whatever the fog now is. */
  let painted: Environment | null = null;
  let backdropSeason: keyof typeof BACKDROP_PALETTES = "winter";
  let recoloured = 0;
  const follow = (): void => {
    const environment = environmentOf(scene);
    if (environment === painted || !(scene.fog instanceof THREE.Fog)) return;
    painted = environment;
    const { time, season, snowCover } = environment;
    const { uniforms } = dome.material;
    for (const [name, hex] of Object.entries(DOME[time])) (uniforms[name]!.value as THREE.Color).set(hex);
    (uniforms.uHaze!.value as THREE.Color).copy(scene.fog.color);
    uniforms.uCloudCut!.value = environment.cloudCut;
    uniforms.uOvercast!.value = environment.overcast;
    // A little brighter than the haze below it when dry, so that the sheet reads as cloud.
    (uniforms.uSheet!.value as THREE.Color).copy(scene.fog.color).multiplyScalar(environment.wet ? 0.9 : 1.1);
    uniforms.uStars!.value = environment.stars;
    // At dusk only the high sky is dark enough; at night stars reach down near the roofs.
    const [from, to] = time === "night" ? [0.03, 0.2] : [0.12, 0.45];
    (uniforms.uStarFade!.value as THREE.Vector2).set(from!, to!);
    // The backdrop's colours are baked toward the dusk haze. Scaling by the new haze over that
    // one keeps its far parts on the horizon colour.
    const dusk = new THREE.Color(HAZE.color);
    const now = scene.fog.color;
    (scenery.material as THREE.MeshBasicMaterial).color.setRGB(now.r / dusk.r, now.g / dusk.g, now.b / dusk.b);
    // A dusted mountain keeps its winter colours.
    const wanted = snowCover > 0 ? "winter" : season;
    if (wanted !== backdropSeason) {
      backdropSeason = wanted;
      // The mountain is far off: it takes its new colours when they are ready, a few frames on,
      // rather than holding up one frame for 120-350 ms.
      const job = ++recoloured;
      void sliced(backdropSteps(input, BACKDROP_PALETTES[wanted])).then(({ colors: fresh }) => {
        if (job !== recoloured) return;
        const colors = geometry.getAttribute("color") as THREE.BufferAttribute;
        colors.copyArray(fresh);
        colors.needsUpdate = true;
      });
    }
  };

  // Clouds hold still when the player asked for reduced motion.
  const still = (): boolean =>
    typeof document !== "undefined" && document.documentElement.classList.contains("reduced-motion");
  let drift = 0;
  return {
    update({ dt }) {
      follow();
      if (still()) return;
      drift = (drift + dt * DRIFT) % 1;
      dome.drift.value = drift;
    },
  };
};
