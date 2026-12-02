/**
 * The skis and poles the avatar carries, as one small mesh (one draw call, only while skiing). The
 * boxes are rebuilt each frame from the feet, the heading, the ground's tilt and where the mitts
 * are, so the poles are always in the hands and the skis always under the boots, whatever the
 * look options or the pose. Flat colours from the art palette. Reads `skiPose.ts` for the boots.
 */
import * as THREE from "three";
import type { Vec3 } from "../../world/types.ts";
import { PALETTE } from "../tokens.ts";
import type { Pose } from "./pose.ts";
import { ankleForward, skiTarget, type SkiAction } from "./skiPose.ts";

export const SKI_GEAR = {
  /** Ski length and width, metres; the tip turns up over the last bit. */
  length: 1.7,
  width: 0.085,
  thickness: 0.025,
  tipLength: 0.2,
  /** Where the boot stands along the ski: the ski reaches this far ahead of the ankle. */
  ahead: 0.2,
  /** How far apart the skis lie, middle to middle. */
  gap: 0.24,
  pole: 1.28,
  poleWidth: 0.022,
  basket: 0.09,
} as const;

/** An oriented box: its middle, its three unit axes and its half sizes along them. */
export interface GearBox {
  name: "ski" | "tip" | "pole" | "basket";
  centre: Vec3;
  axes: [Vec3, Vec3, Vec3];
  half: Vec3;
}

export interface SkiGearFrame {
  feet: Vec3;
  facing: number;
  /** Tilt of the ground along the skis, and the lean of a carve, as the figure is tilted. */
  pitch: number;
  roll: number;
  hands: { L: Vec3; R: Vec3 };
  action: SkiAction;
  /** The pose the avatar is in, to find the boots; the standing figure when unknown. */
  pose: Pose;
}

const COLORS: Record<GearBox["name"], string> = {
  ski: PALETTE.accent,
  tip: PALETTE.deepShadow,
  pole: PALETTE.limestone,
  basket: PALETTE.deepShadow,
};

/** Rotation of figure space into the world: the avatar's heading, then the figure's own tilt. */
function frameMatrix(facing: number, pitch: number, roll: number): THREE.Matrix4 {
  const tilt = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, 0, roll));
  return new THREE.Matrix4().makeRotationY(-facing).multiply(tilt);
}

const toVec = (v: THREE.Vector3): Vec3 => ({ x: v.x, y: v.y, z: v.z });

/** The boxes of the gear in the world. Pure of rendering: tests read these. */
export function gearBoxes(frame: SkiGearFrame): GearBox[] {
  const { feet, facing, pitch, roll, hands, action, pose } = frame;
  const matrix = frameMatrix(facing, pitch, roll);
  const world = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z).applyMatrix4(matrix).add(new THREE.Vector3(feet.x, feet.y, feet.z));
  const axes = (): [Vec3, Vec3, Vec3] => [
    toVec(new THREE.Vector3(1, 0, 0).transformDirection(matrix)),
    toVec(new THREE.Vector3(0, 1, 0).transformDirection(matrix)),
    toVec(new THREE.Vector3(0, 0, 1).transformDirection(matrix)),
  ];
  const boxes: GearBox[] = [];
  const stance = skiTarget(action, pose);
  for (const [side, sign] of [["L", -1], ["R", 1]] as const) {
    // The boot's ankle is `forward` metres ahead of the figure's origin; the ski reaches on past it.
    const forward = ankleForward(stance, side);
    const z = -(forward + SKI_GEAR.ahead);
    const x = sign * SKI_GEAR.gap / 2;
    boxes.push({
      name: "ski", centre: toVec(world(x, SKI_GEAR.thickness / 2, z)), axes: axes(),
      half: { x: SKI_GEAR.width / 2, y: SKI_GEAR.thickness / 2, z: (SKI_GEAR.length - SKI_GEAR.tipLength) / 2 },
    });
    // The upturned tip, a short box tilted up ahead of the flat part.
    const tipZ = z - (SKI_GEAR.length - SKI_GEAR.tipLength) / 2 - SKI_GEAR.tipLength / 2 * 0.95;
    const tilt = new THREE.Matrix4().makeRotationX(0.4);
    const tipAxes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
      .map((a) => toVec(a.applyMatrix4(tilt).transformDirection(matrix))) as [Vec3, Vec3, Vec3];
    boxes.push({
      name: "tip", centre: toVec(world(x, SKI_GEAR.thickness / 2 + 0.035, tipZ)), axes: tipAxes,
      half: { x: SKI_GEAR.width / 2, y: SKI_GEAR.thickness / 2, z: SKI_GEAR.tipLength / 2 },
    });
  }
  // Poles: from the mitt, trailing back and down, planted in the snow behind the boots while pushing.
  const rotate = new THREE.Matrix4().makeRotationY(-facing);
  for (const [side, sign] of [["L", -1], ["R", 1]] as const) {
    const hand = hands[side];
    const pushing = action.stance === "glide" && action.poleSide === sign && !action.still;
    const back = pushing && action.poleClock < 0.35 ? 0.55 + 0.5 * (action.poleClock / 0.35) : 0.4;
    const along = new THREE.Vector3(sign * 0.08, -Math.cos(back), Math.sin(back)).applyMatrix4(rotate);
    const tip = new THREE.Vector3(hand.x, hand.y, hand.z).addScaledVector(along, SKI_GEAR.pole);
    const middle = new THREE.Vector3(hand.x, hand.y, hand.z).addScaledVector(along, SKI_GEAR.pole / 2);
    const up = along.clone().negate();
    const sideways = new THREE.Vector3().crossVectors(up, new THREE.Vector3(0, 0, 1).applyMatrix4(rotate)).normalize();
    const third = new THREE.Vector3().crossVectors(sideways, up).normalize();
    boxes.push({
      name: "pole", centre: toVec(middle), axes: [toVec(sideways), toVec(up), toVec(third)],
      half: { x: SKI_GEAR.poleWidth / 2, y: SKI_GEAR.pole / 2, z: SKI_GEAR.poleWidth / 2 },
    });
    boxes.push({
      name: "basket", centre: toVec(tip.clone().addScaledVector(up, 0.08)), axes: [toVec(sideways), toVec(up), toVec(third)],
      half: { x: SKI_GEAR.basket / 2, y: 0.012, z: SKI_GEAR.basket / 2 },
    });
  }
  return boxes;
}

const BOX_COUNT = 8;
/** Corner signs of a box, and its twelve triangles over them. */
const CORNERS: [number, number, number][] = [
  [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
];
const FACES = [
  [0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5],
];

export interface SkiGear {
  mesh: THREE.Mesh;
  update(frame: SkiGearFrame): void;
}

export function createSkiGear(): SkiGear {
  const positions = new Float32Array(BOX_COUNT * 8 * 3);
  const colors = new Float32Array(BOX_COUNT * 8 * 3);
  const index: number[] = [];
  for (let b = 0; b < BOX_COUNT; b++) for (const face of FACES) index.push(...face.map((i) => b * 8 + i));
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.name = "ski-gear";
  mesh.frustumCulled = false;
  mesh.visible = false;
  const tint = new THREE.Color();
  return {
    mesh,
    update(frame) {
      const boxes = gearBoxes(frame);
      boxes.forEach((box, b) => {
        tint.set(COLORS[box.name]);
        CORNERS.forEach(([sx, sy, sz], c) => {
          const at = (b * 8 + c) * 3;
          const { centre: o, axes: a, half: h } = box;
          positions[at] = o.x + a[0].x * h.x * sx + a[1].x * h.y * sy + a[2].x * h.z * sz;
          positions[at + 1] = o.y + a[0].y * h.x * sx + a[1].y * h.y * sy + a[2].y * h.z * sz;
          positions[at + 2] = o.z + a[0].z * h.x * sx + a[1].z * h.y * sy + a[2].z * h.z * sz;
          tint.toArray(colors, at);
        });
      });
      position.needsUpdate = true;
      geometry.getAttribute("color").needsUpdate = true;
    },
  };
}


/**
 * How high the figure stands so that no part of the skis is under the drawn ground: the highest
 * ground under any point along both skis, less the rise of the skis' tilt at that point. `drawn` is
 * the drawn ground height at (x, z) for a skier at height `fromY`.
 */
export function skiFloor(
  feet: Vec3, facing: number, pitch: number, drawn: (x: number, z: number, fromY: number) => number,
): number {
  let y = feet.y;
  // Every 10 cm along the flat of each ski, so a stair's tread edge is never stepped over.
  const tail = -(SKI_GEAR.length - SKI_GEAR.tipLength) / 2 + SKI_GEAR.ahead;
  const nose = (SKI_GEAR.length - SKI_GEAR.tipLength) / 2 + SKI_GEAR.ahead;
  // The scissoring legs of a glide slide a ski up to 0.25 m along its length, so the range reaches that far too.
  for (let d = tail - 0.25; d <= nose + 0.25 + 1e-6; d += 0.075) {
    for (const side of [-1, 1].flatMap((sign) => [-1, 0, 1].map((edge) => sign * SKI_GEAR.gap / 2 + edge * SKI_GEAR.width / 2))) {
      const x = feet.x + Math.sin(facing) * d + Math.cos(facing) * side;
      const z = feet.z - Math.cos(facing) * d + Math.sin(facing) * side;
      y = Math.max(y, drawn(x, z, feet.y) - d * Math.sin(pitch));
    }
  }
  // A few millimetres of air, so rounding never leaves a ski in the snow.
  return y + 0.004;
}
