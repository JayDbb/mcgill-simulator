/** Snow lying on props is painted out in the shader outside winter, so no geometry is rebuilt. */
import * as THREE from "three";
import { PALETTE } from "../tokens.ts";

/** What shows where the snow was: weathered paint and wood in the shade. */
const BARE = "#4a4852";

export function dryable(material: THREE.MeshLambertMaterial, bare: { value: number }): void {
  const vector = (hex: string): string => {
    const { r, g, b } = new THREE.Color(hex);
    return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBare = bare;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uBare;")
      // Only vertices painted exactly the snow colour change.
      .replace("#include <color_fragment>", `#include <color_fragment>
if (uBare > 0.5 && distance(vColor.rgb, ${vector(PALETTE.snowLight)}) < 0.02) diffuseColor.rgb = ${vector(BARE)};`);
  };
  material.customProgramCacheKey = () => "dryable";
}
