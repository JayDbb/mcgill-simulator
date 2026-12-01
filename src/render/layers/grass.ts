/**
 * Near and far grass (FEAT-204.6): instanced blade clumps on the lawns OSM maps, in the seasons
 * without snow. Near clumps thin out where the wider, sparser far clumps take over. Blades sway
 * in the wind and lie down under the tread samples from `Look.setTreadSamples`. Cosmetic only;
 * two draw calls while shown, none in the snow.
 */
import * as THREE from "three";
import { sampleTerrain } from "../../world/terrain.ts";
import type { WorldData } from "../../world/types.ts";
import { environmentOf } from "../environment.ts";
import type { LayerFactory } from "../layer.ts";
import { BuildingIndex, RibbonIndex } from "./ground/lookup.ts";
import { landmarkOutlines } from "./ground/build.ts";
import { ribbonsOf } from "./ground/ways.ts";
import { CLUMP_STRIDE, GRASS, GrassField, type GrassBand, type Occupied } from "./grass/field.ts";
import { TREAD, TreadTrail } from "./grass/trail.ts";
import { reducedMotion } from "./snowfall.ts";
import { fountainOutlines } from "./water.ts";

/** Instances per band; enough for open lawn all around. */
export const CAPACITY: Record<GrassBand, number> = { near: 22_000, far: 13_000 };

/** Blades per clump, and their size in metres. */
const SHAPE: Record<GrassBand, { blades: number; height: number; width: number; spread: number }> = {
  near: { blades: 5, height: 0.21, width: 0.075, spread: 0.18 },
  far: { blades: 3, height: 0.22, width: 0.2, spread: 0.4 },
};

const COLORS = {
  summer: { root: "#3b5833", tip: "#779a4b" },
  autumn: { root: "#57542f", tip: "#a89349" },
} as const;

/** One clump of single-triangle blades. `position.y` is 1 at a tip and 0 at the root. */
export function clumpGeometry(band: GrassBand): THREE.BufferGeometry {
  const { blades, height, width, spread } = SHAPE[band];
  const positions: number[] = [];
  for (let i = 0; i < blades; i++) {
    const angle = i * 2.399963;
    const out = i === 0 ? 0 : spread * Math.sqrt(i / blades);
    const [cx, cz] = [Math.cos(angle) * out, Math.sin(angle) * out];
    const [ax, az] = [Math.cos(angle + 1.3) * (width / 2), Math.sin(angle + 1.3) * (width / 2)];
    const tall = height * (0.7 + 0.3 * ((i * 7) % blades) / blades);
    positions.push(cx - ax, 0, cz - az, cx + ax, 0, cz + az, cx + Math.cos(angle) * 0.04, tall, cz + Math.sin(angle) * 0.04);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  // Lit like the ground they stand on, whichever way a blade faces.
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const heights = positions.filter((_, i) => i % 3 === 1);
  geometry.setAttribute("tip", new THREE.Float32BufferAttribute(heights.map((y) => (y > 0 ? 1 : 0)), 1));
  return geometry;
}

const VERTEX_DECLARATIONS = /* glsl */ `
attribute vec4 clump;
attribute float clumpGround;
attribute float tip;
uniform float uTime;
uniform float uWind;
uniform vec2 uCentre;
// from, until and fade of this band.
uniform vec3 uBand;
uniform vec4 uTread[${TREAD.stamps}];
varying float vTip;
varying float vShade;
varying float vPressed;
`;

const VERTEX_BODY = /* glsl */ `
vec2 root = clump.xy;
float seed = clump.z;
float turn = seed * 6.2831853;
vec3 transformed = vec3(position);
transformed.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * transformed.xz;
// Density transition: each clump has its own distance at which it grows in or sinks away.
float away = distance(root, uCentre) + (seed - 0.5) * uBand.z;
float grown = 1.0 - smoothstep(uBand.y - uBand.z, uBand.y, away);
if (uBand.x > 0.0) grown *= smoothstep(uBand.x, uBand.x + uBand.z, away);
// Feet and wheels: the nearest, strongest contact flattens a blade and leans it away.
float pressed = 0.0;
vec2 lean = vec2(0.0);
for (int i = 0; i < ${TREAD.stamps}; i++) {
  vec4 stamp = uTread[i];
  if (stamp.z <= 0.0) continue;
  vec2 off = root + transformed.xz - stamp.xy;
  float weight = stamp.z * (1.0 - smoothstep(${(TREAD.radius * 0.45).toFixed(2)}, ${TREAD.radius.toFixed(2)}, length(off)));
  if (weight > pressed) {
    pressed = weight;
    lean = normalize(off + vec2(1e-4, 0.0));
  }
}
transformed.y *= clump.w * grown * (1.0 - 0.88 * pressed);
// Wind: a quick ripple under slow gusts that cross the lawn.
float gust = 0.5 + 0.5 * sin(uTime * 0.7 - dot(root, vec2(0.11, 0.07)));
float sway = sin(uTime * 2.3 + dot(root, vec2(0.9, 0.6)) + turn) * 0.02 + gust * gust * 0.055;
transformed.xz += tip * (vec2(0.85, 0.5) * sway * uWind * grown * (1.0 - pressed) + lean * pressed * 0.24);
// A clump that has not grown in is collapsed, so it costs no pixels.
transformed *= step(0.001, grown);
transformed += vec3(root.x, clumpGround, root.y);
vTip = tip;
vShade = fract(seed * 7.13) - 0.5;
vPressed = pressed;
`;

interface Uniforms {
  uTime: { value: number };
  uWind: { value: number };
  uCentre: { value: THREE.Vector2 };
  uTread: { value: THREE.Vector4[] };
  uRoot: { value: THREE.Color };
  uTipColor: { value: THREE.Color };
}

function grassMaterial(shared: Uniforms, band: GrassBand): THREE.MeshLambertMaterial {
  const { from, until, fade } = GRASS[band];
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: "#05080a" });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared, { uBand: { value: new THREE.Vector3(from, until, fade) } });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_DECLARATIONS}`)
      .replace("#include <begin_vertex>", VERTEX_BODY);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uRoot;\nuniform vec3 uTipColor;\nvarying float vTip;\nvarying float vShade;\nvarying float vPressed;")
      // Two flat bands per blade; pressed blades show their darker side.
      .replace("#include <color_fragment>", `#include <color_fragment>
diffuseColor.rgb = (vTip > 0.45 ? uTipColor : uRoot) * (1.0 + 0.22 * vShade) * (1.0 - 0.55 * vPressed);`)
      // Both faces are lit as ground facing up.
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
normal = normalize(vNormal);`);
  };
  // The two bands share one program; their bands are uniforms.
  material.customProgramCacheKey = () => "grass";
  return material;
}

interface Band {
  name: GrassBand;
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry>;
  clumps: Float32Array;
  ground: Float32Array;
  attributes: THREE.InstancedBufferAttribute[];
}

/** Ground kept bare: every drawn way with a margin, buildings, landmarks and fountains. */
export function bareGround(world: WorldData): Occupied {
  const ribbons = new RibbonIndex(ribbonsOf(world).map((r) => ({ ...r, halfWidth: r.halfWidth + GRASS.margin })));
  const solids = new BuildingIndex([...world.buildings, ...landmarkOutlines(world), ...fountainOutlines()]);
  return (x, z) => ribbons.covered(x, z, 0, () => true) || solids.inside(x, z);
}

export const grass: LayerFactory = ({ scene, world }) => {
  const shared: Uniforms = {
    uTime: { value: 0 },
    uWind: { value: 1 },
    uCentre: { value: new THREE.Vector2() },
    uTread: { value: Array.from({ length: TREAD.stamps }, () => new THREE.Vector4()) },
    uRoot: { value: new THREE.Color(COLORS.summer.root) },
    uTipColor: { value: new THREE.Color(COLORS.summer.tip) },
  };
  const trail = new TreadTrail();
  // Built the first time grass is wanted, so the winter game pays nothing for it.
  let field: GrassField | null = null;
  let bands: Band[] = [];
  let gatheredAt: { x: number; z: number } | null = null;

  const build = (): void => {
    field = new GrassField(world.areas, bareGround(world));
    bands = (["near", "far"] as const).map((name) => {
      const base = clumpGeometry(name);
      const geometry = new THREE.InstancedBufferGeometry();
      for (const [key, attribute] of Object.entries(base.attributes)) geometry.setAttribute(key, attribute);
      const clumps = new Float32Array(CAPACITY[name] * CLUMP_STRIDE);
      const ground = new Float32Array(CAPACITY[name]);
      const attributes = [
        new THREE.InstancedBufferAttribute(clumps, CLUMP_STRIDE).setUsage(THREE.DynamicDrawUsage),
        new THREE.InstancedBufferAttribute(ground, 1).setUsage(THREE.DynamicDrawUsage),
      ];
      geometry.setAttribute("clump", attributes[0]!);
      geometry.setAttribute("clumpGround", attributes[1]!);
      geometry.instanceCount = 0;
      const mesh = new THREE.Mesh(geometry, grassMaterial(shared, name));
      mesh.name = `grass-${name}`;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      scene.add(mesh);
      return { name, mesh, clumps, ground, attributes };
    });
  };

  const gather = (x: number, z: number): void => {
    for (const band of bands) {
      const count = field!.gather(band.name, x, z, band.clumps);
      for (let i = 0; i < count; i++) {
        band.ground[i] = sampleTerrain(world.terrain, band.clumps[i * CLUMP_STRIDE]!, band.clumps[i * CLUMP_STRIDE + 1]!);
      }
      band.mesh.geometry.instanceCount = count;
      for (const attribute of band.attributes) attribute.needsUpdate = true;
    }
    gatheredAt = { x, z };
    document.body.dataset.grass = bands.map((band) => band.mesh.geometry.instanceCount).join(",");
  };

  let time = 0;
  return {
    setTreadSamples(samples) {
      if (environmentOf(scene).grass) trail.add(samples);
    },
    update({ dt, focus }) {
      const environment = environmentOf(scene);
      if (!environment.grass) {
        for (const band of bands) band.mesh.visible = false;
        trail.clear();
        return;
      }
      if (!field) build();
      for (const band of bands) band.mesh.visible = true;
      const colors = COLORS[environment.season === "autumn" ? "autumn" : "summer"];
      shared.uRoot.value.set(colors.root);
      shared.uTipColor.value.set(colors.tip);
      shared.uWind.value = environment.wind;
      // Held still when the player asked for reduced motion; tracks still show and fade.
      if (!reducedMotion(document.documentElement)) time += dt;
      shared.uTime.value = time;
      shared.uCentre.value.set(focus.x, focus.z);
      trail.step(dt);
      shared.uTread.value.forEach((stamp, i) => stamp.fromArray(trail.data, i * 4));
      document.body.dataset.tread = String(trail.size);
      if (!gatheredAt || Math.hypot(focus.x - gatheredAt.x, focus.z - gatheredAt.z) >= GRASS.regather) {
        gather(focus.x, focus.z);
      }
    },
  };
};
