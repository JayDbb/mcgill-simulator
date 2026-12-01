/**
 * The campus bicycle: an original low-poly city bike in the accent red. The whole bike is one draw
 * call; the wheels, cranks, pedals and handlebars move by rewriting their own vertices.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { BIKE, type BikeState } from "../player/bike.ts";
import { CRANK, GRIP, PEDAL, STEER_TURN, STEER_Z } from "../render/character/bikeFit.ts";
import { Kit, type Point } from "../render/props/kit.ts";
import { PALETTE } from "../render/tokens.ts";

const TYRE = "#15171f";
const RIM = "#c3cbe0";
const STEEL = "#6d7690";
const FRAME = PALETTE.accent;
const SADDLE = PALETTE.deepShadow;

const AXLE_Y = BIKE.wheelRadius;
const HUB_Z = BIKE.wheelBase / 2;
export { CRANK };

function wheel(z: number): Kit {
  const kit = new Kit();
  const segments = 14;
  const at = (i: number, r: number): Point => {
    const angle = (i / segments) * Math.PI * 2;
    return [0, AXLE_Y + Math.sin(angle) * r, z + Math.cos(angle) * r];
  };
  for (let i = 0; i < segments; i++) {
    kit.limb(at(i, 0.29), at(i + 1, 0.29), 0.034, 0.034, 5, TYRE);
    kit.limb(at(i, 0.25), at(i + 1, 0.25), 0.014, 0.014, 4, RIM);
  }
  // Five pale spokes, thick enough to read as turning at the game's low resolution.
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    kit.limb([0, AXLE_Y, z], [0, AXLE_Y + Math.sin(angle) * 0.25, z + Math.cos(angle) * 0.25], 0.012, 0.012, 3, RIM);
  }
  kit.limb([-0.05, AXLE_Y, z], [0.05, AXLE_Y, z], 0.04, 0.04, 6, STEEL);
  return kit;
}

function frame(): Kit {
  const kit = new Kit();
  const bottom: Point = [0, CRANK.y, CRANK.z];
  const rear: Point = [0, AXLE_Y, HUB_Z];
  const seat: Point = [0, 0.72, 0.19];
  const head: Point = [0, 0.78, -0.4];
  const headLow: Point = [0, 0.64, -0.43];
  const tube = (a: Point, b: Point, r = 0.028): void => kit.limb(a, b, r, r, 5, FRAME);
  tube(bottom, seat);
  tube(seat, head);
  tube(bottom, headLow, 0.034);
  tube(headLow, head, 0.036);
  for (const x of [-0.045, 0.045]) {
    tube([x, rear[1], rear[2]], [x * 0.5, bottom[1], bottom[2]], 0.018);
    tube([x, rear[1], rear[2]], [x * 0.3, seat[1] - 0.03, seat[2]], 0.018);
  }
  kit.limb(seat, [0, 0.79, 0.21], 0.018, 0.018, 5, STEEL);
  kit.box(0, 0.81, 0.19, 0.12, 0.045, 0.2, SADDLE);
  kit.box(0, 0.805, 0.07, 0.06, 0.035, 0.1, SADDLE);
  // Fender and a small carrier over the back wheel.
  const arc = (angle: number): Point => [0, AXLE_Y + Math.sin(angle) * 0.36, HUB_Z + Math.cos(angle) * 0.36];
  for (let i = 0; i < 5; i++) kit.limb(arc(0.35 + i * 0.4), arc(0.75 + i * 0.4), 0.03, 0.03, 4, FRAME, PALETTE.snowLight);
  kit.box(0, 0.7, 0.6, 0.18, 0.025, 0.3, STEEL, PALETTE.snowShade);
  kit.box(0, AXLE_Y + 0.34, HUB_Z + 0.2, 0.06, 0.05, 0.04, PALETTE.warmLight);
  // The chain ring.
  kit.limb([0.05, CRANK.y, CRANK.z], [0.065, CRANK.y, CRANK.z], 0.085, 0.085, 8, STEEL, undefined, true);
  return kit;
}

function handlebars(): Kit {
  const kit = new Kit();
  for (const x of [-0.05, 0.05]) kit.limb([x, AXLE_Y, -HUB_Z], [x * 0.6, 0.66, -0.43], 0.02, 0.02, 5, FRAME);
  kit.limb([0, 0.66, -0.43], [0, GRIP.y, GRIP.z], 0.024, 0.024, 5, STEEL);
  // A straight bar, wide enough to show on either side of the rider.
  kit.limb([-GRIP.x + 0.04, GRIP.y, GRIP.z], [GRIP.x - 0.04, GRIP.y, GRIP.z], 0.02, 0.02, 5, STEEL);
  // A bell on the left of the bar and a lamp under it.
  kit.post(-0.16, GRIP.z, GRIP.y + 0.015, GRIP.y + 0.055, 0.032, 0.012, 7, RIM);
  kit.box(0, 0.9, -0.43, 0.09, 0.07, 0.07, STEEL);
  kit.box(0, 0.9, -0.47, 0.065, 0.05, 0.015, PALETTE.warmLight);
  return kit;
}

/** One rubber grip, turning with the bars: `side` is -1 for the left. */
function grip(side: number): Kit {
  const kit = new Kit();
  kit.limb([side * (GRIP.x - 0.055), GRIP.y, GRIP.z], [side * (GRIP.x + 0.055), GRIP.y, GRIP.z], GRIP.radius, GRIP.radius, 6, SADDLE, undefined, true);
  return kit;
}

/** Both crank arms, drawn with the right one pointing forward. */
function cranks(): Kit {
  const kit = new Kit();
  for (const side of [-1, 1]) {
    kit.limb([side * 0.085, CRANK.y, CRANK.z], [side * 0.085, CRANK.y, CRANK.z - side * CRANK.length], 0.016, 0.016, 4, STEEL);
  }
  kit.limb([-0.09, CRANK.y, CRANK.z], [0.09, CRANK.y, CRANK.z], 0.022, 0.022, 5, STEEL);
  return kit;
}

/** One pedal, which stays level while its crank turns. */
function pedal(side: number): Kit {
  const kit = new Kit();
  kit.box(side * PEDAL.x, CRANK.y, CRANK.z - side * CRANK.length, PEDAL.width, PEDAL.thickness, PEDAL.depth, RIM, PALETTE.snowLight);
  return kit;
}

const PARTS = {
  frame, handlebars, leftGrip: () => grip(-1), rightGrip: () => grip(1), frontWheel: () => wheel(-HUB_Z), rearWheel: () => wheel(HUB_Z), cranks,
  leftPedal: () => pedal(-1), rightPedal: () => pedal(1),
} as const;
export type BikePart = keyof typeof PARTS;

/** The whole bike as one geometry, and where each part's vertices are in it. */
export function bikeGeometry(): { geometry: THREE.BufferGeometry; ranges: Record<BikePart, { start: number; count: number }> } {
  const ranges = {} as Record<BikePart, { start: number; count: number }>;
  let start = 0;
  const pieces = (Object.keys(PARTS) as BikePart[]).map((name) => {
    const geometry = PARTS[name]().geometry();
    const count = geometry.getAttribute("position").count;
    ranges[name] = { start, count };
    start += count;
    return geometry;
  });
  const geometry = mergeGeometries(pieces);
  if (!geometry) throw new Error("Could not merge bike geometry");
  pieces.forEach((piece) => piece.dispose());
  return { geometry, ranges };
}

interface Rig {
  geometry: THREE.BufferGeometry;
  ranges: Record<BikePart, { start: number; count: number }>;
  restPosition: Float32Array;
  restNormal: Float32Array;
  /** The angles last written, so a still bike costs nothing. */
  posed: string;
}

export function createBikeMesh(): THREE.Group {
  const root = new THREE.Group();
  root.name = "bike";
  // Heading first, then pitch about the axle and lean about the frame.
  root.rotation.order = "YXZ";
  const { geometry, ranges } = bikeGeometry();
  const rig: Rig = {
    geometry,
    ranges,
    restPosition: Float32Array.from(geometry.getAttribute("position").array),
    restNormal: Float32Array.from(geometry.getAttribute("normal").array),
    posed: "",
  };
  // No castShadow: a parked bike must not raise the shadow-pass draw budget (smoke DRAW_LIMIT).
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  // The moving parts stay close to the rest shape, but the bounds are computed from the rest pose only.
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += 0.2;
  root.add(mesh);
  root.userData.rig = rig;
  return root;
}

const scratch = new THREE.Vector3();

/** Rewrites one part from its rest shape. */
function pose(rig: Rig, part: BikePart, point: THREE.Matrix4, normal: THREE.Matrix4): void {
  const position = rig.geometry.getAttribute("position") as THREE.BufferAttribute;
  const normals = rig.geometry.getAttribute("normal") as THREE.BufferAttribute;
  const { start, count } = rig.ranges[part];
  for (let i = start; i < start + count; i++) {
    scratch.fromArray(rig.restPosition, i * 3).applyMatrix4(point);
    position.setXYZ(i, scratch.x, scratch.y, scratch.z);
    scratch.fromArray(rig.restNormal, i * 3).transformDirection(normal);
    normals.setXYZ(i, scratch.x, scratch.y, scratch.z);
  }
}

/** A turn about a line parallel to the x axis through (y, z). */
function spin(angle: number, y: number, z: number): THREE.Matrix4 {
  return new THREE.Matrix4().makeTranslation(0, y, z)
    .multiply(new THREE.Matrix4().makeRotationX(angle))
    .multiply(new THREE.Matrix4().makeTranslation(0, -y, -z));
}

function animate(rig: Rig, wheelAngle: number, pedalPhase: number, steer: number): void {
  const key = `${wheelAngle.toFixed(3)}|${pedalPhase.toFixed(3)}|${steer.toFixed(3)}`;
  if (key === rig.posed) return;
  rig.posed = key;
  // Forward is -z, so rolling forward is a negative turn about x.
  const turn = new THREE.Matrix4().makeTranslation(0, 0, STEER_Z)
    .multiply(new THREE.Matrix4().makeRotationY(-steer * STEER_TURN))
    .multiply(new THREE.Matrix4().makeTranslation(0, 0, -STEER_Z));
  const front = turn.clone().multiply(spin(-wheelAngle, AXLE_Y, -HUB_Z));
  pose(rig, "frontWheel", front, front);
  pose(rig, "handlebars", turn, turn);
  pose(rig, "leftGrip", turn, turn);
  pose(rig, "rightGrip", turn, turn);
  const rear = spin(-wheelAngle, AXLE_Y, HUB_Z);
  pose(rig, "rearWheel", rear, rear);
  const crank = spin(-pedalPhase, CRANK.y, CRANK.z);
  pose(rig, "cranks", crank, crank);
  const level = new THREE.Matrix4();
  for (const [part, side] of [["leftPedal", -1], ["rightPedal", 1]] as const) {
    // The pedal follows the end of its crank without turning with it.
    const rest = new THREE.Vector3(0, CRANK.y, CRANK.z - side * CRANK.length);
    const moved = rest.clone().applyMatrix4(crank);
    pose(rig, part, new THREE.Matrix4().makeTranslation(0, moved.y - rest.y, moved.z - rest.z), level);
  }
  rig.geometry.getAttribute("position").needsUpdate = true;
  rig.geometry.getAttribute("normal").needsUpdate = true;
}

/** The bike `alpha` of the way from the last step to this one, so it moves with the rider between steps. */
export function blendBike(previous: BikeState, current: BikeState, alpha: number): BikeState {
  const mix = (a: number, b: number): number => a + (b - a) * alpha;
  const { x, y, z } = current.position;
  // A called or newly taken bike jumps there; it does not glide across the campus.
  if (Math.hypot(x - previous.position.x, z - previous.position.z) > 1) return current;
  return {
    ...current,
    position: { x: mix(previous.position.x, x), y: mix(previous.position.y, y), z: mix(previous.position.z, z) },
    yaw: mix(previous.yaw, current.yaw),
    pitch: mix(previous.pitch, current.pitch),
    roll: mix(previous.roll, current.roll),
    wheelAngle: mix(previous.wheelAngle, current.wheelAngle),
    pedalPhase: mix(previous.pedalPhase, current.pedalPhase),
  };
}

export function syncBikeMesh(mesh: THREE.Group, bike: BikeState): void {
  mesh.position.set(bike.position.x, bike.position.y, bike.position.z);
  mesh.rotation.set(bike.pitch, -bike.yaw, bike.roll);
  animate(mesh.userData.rig as Rig, bike.wheelAngle, bike.pedalPhase, bike.steer);
  mesh.visible = true;
}
