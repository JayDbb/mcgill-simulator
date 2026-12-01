/**
 * Wayfinding signs: French first, text only from OSM names, no logos.
 * All faces share one canvas atlas and one mesh.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { WorldCollision } from "../../world/types.ts";
import { PALETTE } from "../tokens.ts";
import { Kit } from "./kit.ts";
import type { Sign, SignEntry } from "./schema.ts";

const CELL_WIDTH = 640;
const ROW = 120;
const MARGIN = 10;
const PANEL_WIDTH = 2.4;
const ROW_HEIGHT = (PANEL_WIDTH * ROW) / CELL_WIDTH;
const PANEL_BOTTOM = 1;
const HALF_DEPTH = 0.04;
/** The two posts stand this far from the sign's centre, along its face. */
export const SIGN_POST_OFFSET = PANEL_WIDTH / 2 + 0.06;

/**
 * Where the arrow points for someone reading the face that looks along `facing`:
 * eighths of a turn, 0 straight ahead (up), 2 right, 4 behind, 6 left.
 */
export function arrowStep(sign: { x: number; z: number }, facing: number, target: { x: number; z: number }): number {
  // The reader looks the opposite way to the face.
  const reading = facing + Math.PI;
  const bearing = Math.atan2(target.x - sign.x, -(target.z - sign.z));
  return ((Math.round((bearing - reading) / (Math.PI / 4)) % 8) + 8) % 8;
}

function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, step: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((step * Math.PI) / 4);
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(28, -2);
  ctx.lineTo(10, -2);
  ctx.lineTo(10, 32);
  ctx.lineTo(-10, 32);
  ctx.lineTo(-10, -2);
  ctx.lineTo(-28, -2);
  ctx.closePath();
  ctx.fillStyle = PALETTE.warmLight;
  ctx.fill();
  ctx.restore();
}

function drawFace(ctx: CanvasRenderingContext2D, top: number, left: number, sign: Sign, facing: number, rows: number): void {
  ctx.fillStyle = PALETTE.deepShadow;
  ctx.fillRect(left, top, CELL_WIDTH, rows * ROW);
  sign.entries.forEach((entry: SignEntry, i) => {
    const y = top + i * ROW;
    if (i > 0) {
      ctx.fillStyle = "#3a4566";
      ctx.fillRect(left + MARGIN, y - 2, CELL_WIDTH - MARGIN * 2, 3);
    }
    const step = arrowStep(sign, facing, entry);
    // Arrows that point right sit on the right edge; all others on the left.
    const onRight = step >= 1 && step <= 3;
    drawArrow(ctx, left + (onRight ? CELL_WIDTH - 52 : 52), y + ROW / 2, step);
    const textLeft = left + (onRight ? 22 : 100);
    const textWidth = CELL_WIDTH - 122;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 44px system-ui, sans-serif";
    ctx.fillText(entry.fr, textLeft, y + (entry.en ? 56 : 74), textWidth);
    if (entry.en) {
      ctx.fillStyle = "#b9c4e4";
      ctx.font = "italic 34px system-ui, sans-serif";
      ctx.fillText(entry.en, textLeft, y + 100, textWidth);
    }
  });
}

export function signMeshes(signs: readonly Sign[], collision: WorldCollision, anisotropy: number): THREE.Object3D[] {
  if (!signs.length) return [];
  const rows = Math.max(...signs.map((s) => s.entries.length));
  const cellHeight = rows * ROW;
  const canvas = document.createElement("canvas");
  canvas.width = CELL_WIDTH * 2;
  canvas.height = cellHeight * signs.length;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is not available");

  const faces: THREE.BufferGeometry[] = [];
  const frames: THREE.BufferGeometry[] = [];
  signs.forEach((sign, row) => {
    // Front and then back, side by side in the atlas.
    const y = collision.terrainHeight(sign.x, sign.z);
    const height = sign.entries.length * ROW_HEIGHT;
    const world = new THREE.Matrix4().makeRotationY(-sign.heading).setPosition(sign.x, y, sign.z);
    for (const side of [0, 1]) {
      drawFace(ctx, row * cellHeight, side * CELL_WIDTH, sign, sign.heading + side * Math.PI, rows);
      const face = new THREE.PlaneGeometry(PANEL_WIDTH, height);
      const uv = face.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) {
        const u = (side + uv.getX(i)) / 2;
        const used = sign.entries.length * ROW;
        const v = 1 - (row * cellHeight + (1 - uv.getY(i)) * used) / canvas.height;
        uv.setXY(i, u, v);
      }
      // A plane faces +z; the sign's front is local -z.
      face.rotateY(side === 0 ? Math.PI : 0);
      face.translate(0, PANEL_BOTTOM + height / 2, side === 0 ? -HALF_DEPTH - 0.004 : HALF_DEPTH + 0.004);
      face.applyMatrix4(world);
      faces.push(face);
    }
    const kit = new Kit();
    kit.box(0, PANEL_BOTTOM + height / 2, 0, PANEL_WIDTH + 0.04, height + 0.04, HALF_DEPTH * 2, "#2b3350");
    kit.box(0, PANEL_BOTTOM + height + 0.07, 0, PANEL_WIDTH + 0.2, 0.09, 0.18, PALETTE.snowLight);
    for (const x of [-SIGN_POST_OFFSET, SIGN_POST_OFFSET]) {
      kit.post(x, 0, -0.3, PANEL_BOTTOM + height + 0.08, 0.06, 0.06, 6, "#222838", PALETTE.snowLight);
    }
    const frame = kit.geometry();
    frame.applyMatrix4(world);
    frames.push(frame);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  const merge = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const merged = mergeGeometries(parts);
    if (!merged) throw new Error("Could not merge sign geometry");
    parts.forEach((part) => part.dispose());
    return merged;
  };
  // Unlit, so the text stays readable in the blue hour.
  const text = new THREE.Mesh(merge(faces), new THREE.MeshBasicMaterial({ map: texture, color: "#d8d8e0" }));
  text.name = "props-sign-faces";
  const frame = new THREE.Mesh(merge(frames), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  frame.name = "props-sign-frames";
  return [text, frame];
}
