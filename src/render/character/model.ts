/**
 * ART-109.2: an original low-poly winter student, built from boxes and tapered prisms.
 * All parts are merged into one skinned mesh, each part following one bone, so the whole figure
 * is one draw call. The dark outline is in the same mesh: a slightly larger inside-out copy of
 * each outer part, of which only the far side shows. No textures, logos or lettering.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { NIGHT_RIM } from "../nightRim.ts";
import { PALETTE } from "../tokens.ts";
import type { Outfit } from "./colorways.ts";
import { BODY_GIRTH, DEFAULT_LOOK, HAIR_COLOR_HEX, NOSE_HEX, PANTS_HEX, SKIN_HEX, type LookOptions } from "./look.ts";
import { HIP_HEIGHT, JOINTS, LEG, type Joint, type Pose } from "./pose.ts";

type Point = [x: number, y: number, z: number];

/** Each joint's parent and its rest position in model space (feet at the origin, facing -z). */
export const SKELETON: Record<Joint, { parent: Joint | null; at: Point }> = {
  hips: { parent: null, at: [0, HIP_HEIGHT, 0] },
  spine: { parent: "hips", at: [0, 0.93, 0] },
  head: { parent: "spine", at: [0, 1.42, 0] },
  scarf: { parent: "spine", at: [0.12, 1.43, 0.265] },
  armL: { parent: "spine", at: [-0.245, 1.33, 0] },
  elbowL: { parent: "armL", at: [-0.255, 1.08, 0] },
  armR: { parent: "spine", at: [0.245, 1.33, 0] },
  elbowR: { parent: "armR", at: [0.255, 1.08, 0] },
  legL: { parent: "hips", at: [-0.105, HIP_HEIGHT, 0] },
  kneeL: { parent: "legL", at: [-0.105, HIP_HEIGHT - LEG.thigh, 0] },
  footL: { parent: "kneeL", at: [-0.105, LEG.ankle, 0] },
  legR: { parent: "hips", at: [0.105, HIP_HEIGHT, 0] },
  kneeR: { parent: "legR", at: [0.105, HIP_HEIGHT - LEG.thigh, 0] },
  footR: { parent: "kneeR", at: [0.105, LEG.ankle, 0] },
};

const BOOT = "#6b4129";
const SOLE = "#201a1c";
const DARK = "#1c1d29";
const OUTLINE = 0.016;

export interface Part {
  joint: Joint;
  color: string;
  center: Point;
  /** Width, height, depth. */
  size: Point;
  /** Top width and depth as a fraction of the bottom's. */
  taper?: number;
  /** Eight sides instead of four: a rounder, puffier shape. */
  round?: boolean;
  outline: boolean;
}

/** The coat sleeve and its cuff: the first-person hand wears the same ones (src/render/viewmodel). */
export function armColors(outfit: Outfit, look: LookOptions): { sleeve: string; cuff: string; mitts: string } {
  return { sleeve: look.top === "vest" ? outfit.trim : outfit.coat, cuff: outfit.coatShade, mitts: outfit.mitts };
}

export function figureParts(outfit: Outfit, look: LookOptions = DEFAULT_LOOK): Part[] {
  const list: Part[] = [];
  type Shape = Partial<Pick<Part, "taper" | "round">>;
  const add = (joint: Joint, color: string, center: Point, size: Point, shape: Shape = {}): void => {
    list.push({ joint, color, center, size, outline: true, ...shape });
  };
  /** A flat detail on a surface; it gets no outline of its own. */
  const flat = (joint: Joint, color: string, center: Point, size: Point, shape: Shape = {}): void => {
    list.push({ joint, color, center, size, outline: false, ...shape });
  };

  const g = BODY_GIRTH[look.body];
  /** Body parts grow in width and depth about their own joint; heights and positions stay. */
  const fat = (size: Point): Point => [size[0] * g, size[1], size[2] * g];
  const trousers = look.pants === DEFAULT_LOOK.pants ? outfit.trousers : PANTS_HEX[look.pants];
  const hair = HAIR_COLOR_HEX[look.hairColor];
  const { sleeve, cuff } = armColors(outfit, look);

  if (look.top === "jacket") {
    // A waist-length padded jacket: a straight hem, a high collar and no hood.
    add("spine", outfit.coat, [0, 0.93, 0], fat([0.41, 0.15, 0.295]), { round: true });
    flat("spine", outfit.coatShade, [0, 0.862, 0], fat([0.425, 0.03, 0.308]), { round: true });
  } else {
    // Parka: a flared hem, a quilted puffy body and rounded shoulders.
    add("spine", outfit.coat, [0, 0.89, 0], fat([0.43, 0.2, 0.31]), { round: true, taper: 0.9 });
    flat("spine", outfit.coatShade, [0, 0.805, 0], fat([0.445, 0.035, 0.322]), { round: true });
  }
  add("spine", outfit.coat, [0, 1.11, 0], fat([0.39, 0.26, 0.28]), { round: true, taper: 1.1 });
  add("spine", outfit.coat, [0, 1.3, 0], fat([0.435, 0.14, 0.305]), { round: true, taper: 0.86 });
  add("spine", outfit.coat, [0, 1.39, 0], fat([0.37, 0.06, 0.25]), { round: true, taper: 0.62 });
  flat("spine", outfit.coatShade, [0, 0.99, 0], fat([0.404, 0.022, 0.292]), { round: true });
  flat("spine", outfit.coatShade, [0, 1.235, 0], fat([0.434, 0.022, 0.31]), { round: true });
  flat("spine", DARK, [0, 1.09, -0.145 * g], [0.026, 0.52, 0.025]);
  for (const x of [-0.1, 0.1]) flat("spine", outfit.coatShade, [x, 0.9, -0.147 * g], [0.1, 0.03, 0.025]);
  if (look.top === "jacket") add("spine", outfit.coatShade, [0, 1.4, 0.02], fat([0.3, 0.07, 0.25]), { round: true });
  // A hood folded down behind the neck.
  else if (look.top === "parka") add("spine", outfit.coatShade, [0, 1.375, 0.14], [0.27, 0.11, 0.1], { taper: 0.85 });

  // A student's backpack, with straps down the front.
  add("spine", outfit.pack, [0, 1.175, 0.19], [0.28, 0.37, 0.115], { taper: 0.84 });
  flat("spine", DARK, [0, 1.065, 0.25], [0.2, 0.13, 0.022]);
  flat("spine", outfit.trim, [0, 1.12, 0.261], [0.14, 0.018, 0.008]);
  for (const x of [-0.125, 0.125]) flat("spine", outfit.pack, [x, 1.25, -0.152], [0.045, 0.27, 0.022]);

  // Scarf: wrapped round the neck, a short end in front and a striped end down the back.
  add("spine", outfit.scarf, [0, 1.43, -0.005], [0.31, 0.085, 0.27], { round: true, taper: 0.9 });
  flat("spine", outfit.scarf, [-0.07, 1.31, -0.172], [0.09, 0.2, 0.035]);
  flat("spine", outfit.stripe, [-0.07, 1.24, -0.176], [0.095, 0.03, 0.037]);
  // The end lies over the backpack and hangs from there, so it stays joined when it flies.
  add("spine", outfit.scarf, [0.12, 1.423, 0.19], [0.1, 0.055, 0.16]);
  add("scarf", outfit.scarf, [0.12, 1.29, 0.272], [0.1, 0.29, 0.034]);
  flat("scarf", outfit.stripe, [0.12, 1.21, 0.272], [0.106, 0.035, 0.038]);
  flat("scarf", outfit.stripe, [0.12, 1.162, 0.272], [0.106, 0.022, 0.038]);

  // Head, face and hair.
  add("head", SKIN_HEX[look.skin], [0, 1.52, -0.005], [0.225, 0.17, 0.215], { taper: 0.96 });
  hairParts(hair, look, add, flat);
  for (const x of [-0.052, 0.052]) flat("head", DARK, [x, 1.538, -0.114], [0.03, 0.032, 0.012]);
  flat("head", NOSE_HEX[look.skin], [0, 1.503, -0.12], [0.035, 0.035, 0.028]);

  if (look.hat === "toque") {
    // Toque: a folded brim, a tapered crown and a pompom.
    add("head", outfit.trim, [0, 1.595, 0], [0.268, 0.055, 0.255], { round: true });
    add("head", outfit.toque, [0, 1.651, 0.002], [0.254, 0.062, 0.244], { round: true, taper: 0.68 });
    add("head", outfit.trim, [0, 1.699, 0.008], [0.085, 0.066, 0.085], { round: true, taper: 0.7 });
  }

  for (const side of ["L", "R"] as const) {
    const x = side === "L" ? -1 : 1;
    const upper: Joint = `arm${side}`;
    const lower: Joint = `elbow${side}`;
    add(upper, sleeve, [x * 0.262, 1.225, 0], fat([0.125, 0.29, 0.14]), { round: true, taper: 1.08 });
    flat(upper, cuff, [x * 0.262, 1.2, 0], fat([0.134, 0.018, 0.148]), { round: true });
    add(lower, sleeve, [x * 0.265, 0.98, 0], fat([0.11, 0.2, 0.125]), { round: true, taper: 1.12 });
    add(lower, cuff, [x * 0.265, 0.877, 0], fat([0.12, 0.045, 0.133]), { round: true });
    add(lower, outfit.mitts, [x * 0.265, 0.815, -0.005], [0.09, 0.095, 0.115], { taper: 1.08 });

    add(`leg${side}`, trousers, [x * 0.105, 0.66, 0], fat([0.145, 0.42, 0.165]), { round: true, taper: 1.12 });
    add(`knee${side}`, trousers, [x * 0.105, 0.34, 0], fat([0.12, 0.25, 0.135]), { round: true, taper: 1.16 });
    // Winter boots: a tall shaft with a pale lining at the top, a toe and a thick sole.
    add(`knee${side}`, BOOT, [x * 0.105, 0.175, 0.002], [0.15, 0.15, 0.165], { round: true });
    flat(`knee${side}`, outfit.trim, [x * 0.105, 0.262, 0.002], [0.165, 0.042, 0.18], { round: true });
    add(`foot${side}`, BOOT, [x * 0.105, 0.072, -0.035], [0.155, 0.085, 0.235], { taper: 0.9 });
    add(`foot${side}`, SOLE, [x * 0.105, 0.019, -0.035], [0.168, 0.038, 0.25]);
  }
  return list;
}

type Adder = (joint: Joint, color: string, center: Point, size: Point, shape?: Partial<Pick<Part, "taper" | "round">>) => void;

/** Hair on the head bone: it turns with the head and stays clear of the backpack behind it. */
function hairParts(hair: string, look: LookOptions, add: Adder, flat: Adder): void {
  // Under a toque only the back and sides show; bare-headed, a crown covers the top.
  if (look.hat === "bare") add("head", hair, [0, 1.6, 0.005], [0.235, 0.075, 0.225], { round: true, taper: 0.92 });
  switch (look.hair) {
    case "cropped":
      add("head", hair, [0, 1.515, 0.075], [0.245, 0.14, 0.09]);
      for (const x of [-0.117, 0.117]) flat("head", hair, [x, 1.545, 0.015], [0.022, 0.1, 0.1]);
      break;
    case "long":
      add("head", hair, [0, 1.405, 0.08], [0.25, 0.3, 0.07]);
      for (const x of [-0.12, 0.12]) add("head", hair, [x, 1.46, 0.02], [0.03, 0.2, 0.15]);
      break;
    case "ponytail":
      add("head", hair, [0, 1.515, 0.075], [0.245, 0.14, 0.09]);
      for (const x of [-0.117, 0.117]) flat("head", hair, [x, 1.545, 0.015], [0.022, 0.1, 0.1]);
      add("head", hair, [0, 1.56, 0.14], [0.08, 0.08, 0.08], { round: true });
      add("head", hair, [0, 1.455, 0.16], [0.06, 0.15, 0.055], { taper: 0.7 });
      break;
    case "curly":
      add("head", hair, [0, 1.53, 0.08], [0.27, 0.17, 0.09], { round: true });
      for (const x of [-0.125, 0.125]) add("head", hair, [x, 1.545, 0.015], [0.045, 0.13, 0.14], { round: true });
      break;
  }
}

export function partGeometry(part: Part, grow: number, color: THREE.Color): THREE.BufferGeometry {
  const sides = part.round ? 8 : 4;
  // A prism turned so that opposite flat sides are exactly one unit apart.
  const unit = 1 / (2 * Math.cos(Math.PI / sides));
  const indexed = new THREE.CylinderGeometry(unit * (part.taper ?? 1), unit, 1, sides, 1, false, Math.PI / sides);
  const geometry = indexed.toNonIndexed();
  indexed.dispose();
  geometry.deleteAttribute("uv");
  const [w, h, d] = part.size;
  geometry.scale(w + 2 * grow, h + 2 * grow, d + 2 * grow);
  geometry.translate(...part.center);
  geometry.computeVertexNormals();
  const inked = grow > 0;
  if (inked) {
    // Reverse every triangle, so only the inside of the larger copy is drawn.
    for (const attribute of Object.values(geometry.attributes) as THREE.BufferAttribute[]) {
      const { array, itemSize } = attribute;
      for (let i = 0; i < attribute.count; i += 3) {
        for (let k = 0; k < itemSize; k++) {
          const a = (i + 1) * itemSize + k;
          const b = (i + 2) * itemSize + k;
          const held = array[a]!;
          array[a] = array[b]!;
          array[b] = held;
        }
      }
    }
  }
  const count = geometry.getAttribute("position").count;
  const colors = new Float32Array(count * 3);
  const skinIndex = new Uint16Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  const bone = JOINTS.indexOf(part.joint);
  for (let i = 0; i < count; i++) {
    colors.set([color.r, color.g, color.b], i * 3);
    skinIndex[i * 4] = bone;
    skinWeight[i * 4] = 1;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("ink", new THREE.BufferAttribute(new Float32Array(count).fill(inked ? 1 : 0), 1));
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
  return geometry;
}

export function characterGeometry(outfit: Outfit, look: LookOptions = DEFAULT_LOOK): THREE.BufferGeometry {
  const ink = new THREE.Color(PALETTE.deepShadow);
  const pieces = figureParts(outfit, look).flatMap((part) => {
    const solid = partGeometry(part, 0, new THREE.Color(part.color));
    return part.outline ? [solid, partGeometry(part, OUTLINE, ink)] : [solid];
  });
  const merged = mergeGeometries(pieces);
  pieces.forEach((piece) => piece.dispose());
  if (!merged) throw new Error("Could not merge the character geometry");
  return merged;
}

/**
 * Flat-shaded, with two helps against the dusk: the figure keeps some of its own colour where
 * no light reaches it, and a pale cold rim separates its edges from dark walls.
 * The outline ignores light, so it stays dark against the snow.
 */
export function characterMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute float ink;\nvarying float vInk;\n${shader.vertexShader}`
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvInk = ink;");
    shader.uniforms.uNightRim = NIGHT_RIM;
    shader.fragmentShader = `varying float vInk;\nuniform float uNightRim;\n${shader.fragmentShader}`.replace(
      "#include <opaque_fragment>",
      `float rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
      outgoingLight += diffuseColor.rgb * (0.3 + 0.95 * uNightRim) + vec3(0.2, 0.27, 0.45) * rim * (0.45 + 1.2 * uNightRim);
      if (vInk > 0.5) outgoingLight = diffuseColor.rgb;
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => "winter-student";
  return material;
}

export interface Figure {
  mesh: THREE.SkinnedMesh;
  apply(pose: Pose): void;
  /**
   * Writes the world position of every distinct boot vertex of one side, as the figure stands now
   * (call after `apply` and an `updateMatrixWorld` of its parent). Returns how many were written.
   */
  bootPoints(side: "L" | "R", out: THREE.Vector3[]): number;
}

/** The unique vertices of each boot, with the bone that moves them, in that bone's rest frame. */
function bootVertices(geometry: THREE.BufferGeometry): Record<"L" | "R", { joint: Joint; at: Point }[]> {
  const position = geometry.getAttribute("position");
  const color = geometry.getAttribute("color");
  const ink = geometry.getAttribute("ink");
  const skin = geometry.getAttribute("skinIndex");
  const wanted = [new THREE.Color(BOOT), new THREE.Color(SOLE)];
  const out: Record<"L" | "R", { joint: Joint; at: Point }[]> = { L: [], R: [] };
  const seen = new Set<string>();
  for (let i = 0; i < position.count; i++) {
    if (ink.getX(i) > 0.5) continue;
    if (!wanted.some((c) => Math.abs(c.r - color.getX(i)) + Math.abs(c.g - color.getY(i)) + Math.abs(c.b - color.getZ(i)) < 1e-4)) continue;
    const joint = JOINTS[skin.getX(i)]!;
    if (!/^(knee|foot)/.test(joint)) continue;
    const at: Point = [position.getX(i), position.getY(i), position.getZ(i)];
    const key = `${joint}${at.map((v) => Math.round(v * 1000)).join(",")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const origin = SKELETON[joint].at;
    out[joint.endsWith("L") ? "L" : "R"].push({ joint, at: [at[0] - origin[0], at[1] - origin[1], at[2] - origin[2]] });
  }
  return out;
}

export function buildFigure(outfit: Outfit, look: LookOptions = DEFAULT_LOOK): Figure {
  const bones = {} as Record<Joint, THREE.Bone>;
  for (const joint of JOINTS) {
    bones[joint] = new THREE.Bone();
    bones[joint].name = joint;
  }
  const mesh = new THREE.SkinnedMesh(characterGeometry(outfit, look), characterMaterial());
  mesh.name = "winter-student";
  for (const joint of JOINTS) {
    const { parent, at } = SKELETON[joint];
    const origin: Point = parent ? SKELETON[parent].at : [0, 0, 0];
    bones[joint].position.set(at[0] - origin[0], at[1] - origin[1], at[2] - origin[2]);
    (parent ? bones[parent] : mesh).add(bones[joint]);
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(JOINTS.map((joint) => bones[joint])));
  // Animated limbs can leave the rest-pose bounds; it is one small mesh near the camera.
  mesh.frustumCulled = false;
  const boots = bootVertices(mesh.geometry);
  return {
    mesh,
    bootPoints(side, out) {
      const list = boots[side];
      for (let i = 0; i < list.length; i++) {
        const { joint, at } = list[i]!;
        (out[i] ??= new THREE.Vector3()).set(at[0], at[1], at[2]).applyMatrix4(bones[joint].matrixWorld);
      }
      return list.length;
    },
    apply(pose) {
      bones.hips.position.y = HIP_HEIGHT + pose.lift;
      for (const joint of JOINTS) bones[joint].rotation.set(...pose.joints[joint]);
    },
  };
}
