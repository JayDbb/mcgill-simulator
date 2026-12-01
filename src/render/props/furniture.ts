/** Original low-poly street furniture. Origin on the ground; a prop's front is local -z. */
import type * as THREE from "three";
import { PALETTE } from "../tokens.ts";
import { Kit, type Point } from "./kit.ts";

const IRON = "#222838";
const STEEL = "#6d7690";
const WOOD = "#7a4f36";
const BIN = "#2f4a45";
const SNOW = PALETTE.snowLight;
export const CONE_ORANGE = "#f26b1d";
const REFLECTOR = "#eef0f4";
const RUBBER = "#15171f";

/** Height of the lantern's light above the ground. */
export const LAMP_HEIGHT = 3.9;

export function lampPostGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  kit.post(0, 0, -0.2, 0.45, 0.19, 0.14, 8, IRON);
  kit.post(0, 0, 0.45, LAMP_HEIGHT - 0.32, 0.085, 0.055, 6, IRON);
  kit.post(0, 0, LAMP_HEIGHT - 0.34, LAMP_HEIGHT - 0.26, 0.09, 0.2, 6, IRON);
  // Corner ribs, cap, snow on the cap and a finial.
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    kit.limb([x * 0.19, LAMP_HEIGHT - 0.26, z * 0.19], [x * 0.27, LAMP_HEIGHT + 0.26, z * 0.27], 0.022, 0.022, 3, IRON);
  }
  kit.post(0, 0, LAMP_HEIGHT + 0.25, LAMP_HEIGHT + 0.36, 0.37, 0.3, 8, IRON);
  kit.post(0, 0, LAMP_HEIGHT + 0.36, LAMP_HEIGHT + 0.5, 0.29, 0.07, 8, SNOW);
  kit.post(0, 0, LAMP_HEIGHT + 0.5, LAMP_HEIGHT + 0.62, 0.035, 0.01, 4, IRON);
  return kit.geometry();
}

/** The glowing glass, drawn unlit. */
export function lanternGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  kit.post(0, 0, LAMP_HEIGHT - 0.26, LAMP_HEIGHT + 0.26, 0.17, 0.25, 8, "#ffffff");
  return kit.geometry();
}

export function benchGeometry(backrest: boolean): THREE.BufferGeometry {
  const kit = new Kit();
  for (const x of [-0.72, 0.72]) {
    kit.box(x, 0.06, -0.17, 0.08, 0.7, 0.08, IRON);
    kit.box(x, 0.06, 0.17, 0.08, 0.7, 0.08, IRON);
    kit.box(x, 0.4, 0, 0.08, 0.05, 0.48, IRON);
    if (backrest) kit.box(x, 0.66, 0.24, 0.08, 0.56, 0.06, IRON);
  }
  for (const z of [-0.16, 0.01, 0.18]) kit.box(0, 0.455, z, 1.75, 0.06, 0.14, WOOD);
  if (backrest) {
    kit.box(0, 0.7, 0.24, 1.75, 0.13, 0.05, WOOD);
    kit.box(0, 0.88, 0.25, 1.75, 0.13, 0.05, WOOD, SNOW);
    kit.box(0, 0.965, 0.25, 1.72, 0.04, 0.07, SNOW);
  }
  // A drift left on the unused end of the seat.
  kit.box(0.5, 0.515, 0.02, 0.62, 0.07, 0.4, SNOW);
  return kit.geometry();
}

export function binGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  kit.post(0, 0, -0.2, 0.88, 0.25, 0.31, 8, BIN);
  kit.post(0, 0, 0.72, 0.78, 0.315, 0.32, 8, STEEL);
  kit.post(0, 0, 0.88, 0.98, 0.34, 0.3, 8, IRON);
  kit.post(0, 0, 0.98, 1.08, 0.27, 0.08, 8, SNOW);
  return kit.geometry();
}

/** Montreal-style post-and-ring bike stand. */
export function postRingGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  kit.post(0, 0, -0.1, 0.96, 0.045, 0.045, 6, STEEL, SNOW);
  const ring = (i: number): Point => {
    const angle = (i / 10) * Math.PI * 2;
    return [Math.cos(angle) * 0.27, 0.66 + Math.sin(angle) * 0.2, 0];
  };
  for (let i = 0; i < 10; i++) kit.limb(ring(i), ring(i + 1), 0.025, 0.025, 4, STEEL);
  return kit.geometry();
}

/** One inverted-U hoop; rows are several instances side by side along local x. */
export function hoopGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  const path: Point[] = [[0, -0.1, -0.35], [0, 0.68, -0.35], [0, 0.84, -0.2], [0, 0.84, 0.2], [0, 0.68, 0.35], [0, -0.1, 0.35]];
  for (let i = 1; i < path.length; i++) kit.limb(path[i - 1]!, path[i]!, 0.035, 0.035, 5, STEEL, SNOW);
  return kit.geometry();
}

export function bollardGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  kit.post(0, 0, -0.15, 0.82, 0.11, 0.095, 8, IRON);
  kit.post(0, 0, 0.66, 0.73, 0.108, 0.108, 8, REFLECTOR);
  kit.post(0, 0, 0.82, 0.94, 0.12, 0.04, 8, SNOW);
  return kit.geometry();
}

export function coneGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  kit.box(0, 0.03, 0, 0.46, 0.06, 0.46, RUBBER);
  const radius = (y: number): number => 0.17 - (y / 1.05) * 0.12;
  const bands: [number, number, string][] = [
    [0.06, 0.42, CONE_ORANGE], [0.42, 0.56, REFLECTOR], [0.56, 0.7, CONE_ORANGE], [0.7, 0.84, REFLECTOR], [0.84, 1.05, CONE_ORANGE],
  ];
  for (const [y0, y1, color] of bands) kit.post(0, 0, y0, y1, radius(y0), radius(y1), 8, color);
  return kit.geometry();
}

export function barrierGeometry(): THREE.BufferGeometry {
  const kit = new Kit();
  for (const x of [-0.78, 0.78]) {
    kit.limb([x, 0, -0.28], [x, 0.95, 0], 0.035, 0.035, 4, IRON);
    kit.limb([x, 0, 0.28], [x, 0.95, 0], 0.035, 0.035, 4, IRON);
  }
  for (const y of [0.52, 0.86]) {
    const stripes = 8;
    for (let i = 0; i < stripes; i++) {
      kit.box(-0.9 + (i + 0.5) * (1.8 / stripes), y, 0, 1.8 / stripes, 0.2, 0.07, i % 2 ? REFLECTOR : CONE_ORANGE);
    }
  }
  kit.box(0, 0.985, 0, 1.8, 0.05, 0.08, SNOW);
  return kit.geometry();
}
