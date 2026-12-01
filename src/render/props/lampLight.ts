/**
 * Dusk lamp light without scene lights: a halo billboard on each lantern and a warm
 * pool draped on the ground. Both are additive and fade out with distance.
 */
import * as THREE from "three";
import type { WorldCollision } from "../../world/types.ts";
import { LIGHT, PALETTE } from "../tokens.ts";
import { LAMP_HEIGHT } from "./furniture.ts";
import type { PropRow } from "./schema.ts";

const POOL_RADIUS = 5.5;
const POOL_RINGS = 5;
const POOL_SEGMENTS = 20;
/** Above the 4 m terrain grid's creases, which a pool's own facets cannot follow exactly. */
const POOL_LIFT = 0.07;
const HALO_SIZE = 2.6;

function lightMaterial(vertexShader: string, strength: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      color: { value: new THREE.Color(PALETTE.warmLight) },
      strength: { value: strength },
      fadeNear: { value: LIGHT.lampFadeNear },
      fadeFar: { value: LIGHT.lampFadeFar * 0.65 },
    },
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform float strength;
      uniform float fadeNear;
      uniform float fadeFar;
      varying float vRadius;
      varying float vDepth;
      void main() {
        float falloff = max(0.0, 1.0 - vRadius);
        float alpha = strength * falloff * falloff * (1.0 - smoothstep(fadeNear, fadeFar, vDepth));
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function lightPools(lamps: readonly PropRow[], collision: WorldCollision): THREE.Mesh {
  const positions: number[] = [];
  const radii: number[] = [];
  const index: number[] = [];
  for (const [cx, cz] of lamps) {
    const first = positions.length / 3;
    for (let r = 0; r <= POOL_RINGS; r++) {
      for (let s = 0; s < POOL_SEGMENTS; s++) {
        const angle = (s / POOL_SEGMENTS) * Math.PI * 2;
        const x = cx + Math.cos(angle) * POOL_RADIUS * (r / POOL_RINGS);
        const z = cz + Math.sin(angle) * POOL_RADIUS * (r / POOL_RINGS);
        positions.push(x, collision.terrainHeight(x, z) + POOL_LIFT, z);
        radii.push(r / POOL_RINGS);
      }
    }
    for (let r = 0; r < POOL_RINGS; r++) {
      for (let s = 0; s < POOL_SEGMENTS; s++) {
        const a = first + r * POOL_SEGMENTS + s;
        const b = first + r * POOL_SEGMENTS + ((s + 1) % POOL_SEGMENTS);
        index.push(a, b, a + POOL_SEGMENTS, b, b + POOL_SEGMENTS, a + POOL_SEGMENTS);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("radius", new THREE.Float32BufferAttribute(radii, 1));
  geometry.setIndex(index);
  const material = lightMaterial(/* glsl */ `
    attribute float radius;
    varying float vRadius;
    varying float vDepth;
    void main() {
      vec4 view = modelViewMatrix * vec4(position, 1.0);
      vRadius = radius;
      vDepth = -view.z;
      gl_Position = projectionMatrix * view;
    }`, 0.5);
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -2;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "props-lamp-pools";
  return mesh;
}

export function lampHalos(lamps: readonly PropRow[], collision: WorldCollision): THREE.Mesh {
  const quad = new THREE.PlaneGeometry(2, 2);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", quad.getAttribute("position"));
  geometry.setIndex(quad.getIndex());
  const centres = new Float32Array(lamps.flatMap(([x, z]) => [x, collision.terrainHeight(x, z) + LAMP_HEIGHT, z]));
  geometry.setAttribute("centre", new THREE.InstancedBufferAttribute(centres, 3));
  geometry.instanceCount = lamps.length;
  const material = lightMaterial(/* glsl */ `
    attribute vec3 centre;
    varying float vRadius;
    varying float vDepth;
    varying vec2 vCorner;
    void main() {
      vec4 view = viewMatrix * vec4(centre, 1.0);
      // Pulled toward the camera so the lantern does not cut the halo in half.
      view.xyz *= 1.0 - 0.4 / max(1.0, length(view.xyz));
      view.xy += position.xy * ${(HALO_SIZE / 2).toFixed(2)};
      vCorner = position.xy;
      vRadius = 0.0;
      vDepth = -view.z;
      gl_Position = projectionMatrix * view;
    }`, 0.55);
  // The halo is round: its radius comes from the interpolated corner.
  material.fragmentShader = material.fragmentShader
    .replace("varying float vRadius;", "varying vec2 vCorner;")
    .replace("1.0 - vRadius", "1.0 - length(vCorner)");
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "props-lamp-halos";
  mesh.frustumCulled = false;
  return mesh;
}
