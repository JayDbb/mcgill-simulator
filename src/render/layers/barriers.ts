/**
 * FEAT-102.7: mapped walls, retaining walls, fences and railings. Walls are drawn as the boxes that
 * block (`barrierPieces`, shared with the collision); open barriers as rails and posts inside the
 * same footprint. One merged mesh for the barriers and one for the snow on top, so two draw calls
 * however many there are. The snow shows in winter and under a dusting, like the roof snow.
 */
import * as THREE from "three";
import { barrierPieces, FOOTING, isMasonry, pieceRing, type BarrierPiece } from "../../world/barriers.ts";
import type { BarrierKind, WorldData } from "../../world/types.ts";
import { environmentOf } from "../environment.ts";
import { finish, sliced, type Steps } from "../../core/slice.ts";
import type { AsyncLayerFactory } from "../layer.ts";
import { MeshBuilder, planarUv, rgb, type Color, type Point } from "./ground/mesh.ts";
import { SNOW_GLOW } from "./ground/terrainMaterial.ts";

const COLORS: Record<BarrierKind, Color> = {
  wall: rgb("#8a8884"),
  retaining: rgb("#6c6a6e"),
  fence: rgb("#2f3446"),
  railing: rgb("#3b4054"),
};
const SNOW_TOP = rgb("#d8e1f2");
const SNOW_SIDE = rgb("#a9b8d6");
/** Snow lying on a top, in metres, and how far it overhangs each side. */
const SNOW = { depth: 0.05, overhang: 0.025 } as const;
/** Open barriers: the bars are this thick and the posts this wide. */
const BAR = 0.06;
const POST = 0.08;

/** The corners of a footprint along a piece, grown by `grow` on every side, as [x, z] pairs. */
function corners(piece: BarrierPiece, grow = 0): [number, number][] {
  const ring = pieceRing(piece);
  const centre = [(piece.ax + piece.bx) / 2, (piece.az + piece.bz) / 2] as const;
  return [0, 1, 2, 3].map((i): [number, number] => {
    const x = ring[i * 2]!;
    const z = ring[i * 2 + 1]!;
    const length = Math.hypot(x - centre[0], z - centre[1]) || 1;
    return [x + ((x - centre[0]) / length) * grow, z + ((z - centre[1]) / length) * grow];
  });
}

/** An upright box on a four-cornered footprint, without its underside. */
function box(mesh: MeshBuilder, ring: [number, number][], y0: number, y1: number, side: Color, top: Color): void {
  const uv = planarUv(2);
  const p = (i: number, y: number): Point => [ring[i]![0], y, ring[i]![1]];
  const cx = ring.reduce((sum, c) => sum + c[0], 0) / 4;
  const cz = ring.reduce((sum, c) => sum + c[1], 0) / 4;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const mx = (ring[i]![0] + ring[j]![0]) / 2 - cx;
    const mz = (ring[i]![1] + ring[j]![1]) / 2 - cz;
    mesh.quad(p(i, y0), p(j, y0), p(j, y1), p(i, y1), [mx, 0, mz], uv, side);
  }
  mesh.quad(p(0, y1), p(1, y1), p(2, y1), p(3, y1), [0, 1, 0], uv, top);
}

/** The footprint of a bar along a piece, no thicker than the piece. */
const slim = (piece: BarrierPiece, width: number): [number, number][] =>
  corners({ ...piece, thickness: Math.min(width, piece.thickness) });

export function barrierGeometry(world: WorldData): { body: MeshBuilder; snow: MeshBuilder } {
  return finish(barrierSteps(world));
}

/** Pieces made between two turns of the browser. */
const PIECES_PER_TURN = 60;

/** The same build in steps, for `sliced`: in one go it is 85-150 ms. */
export function* barrierSteps(world: WorldData): Steps<{ body: MeshBuilder; snow: MeshBuilder }> {
  const body = new MeshBuilder();
  const snow = new MeshBuilder();
  let made = 0;
  for (const piece of barrierPieces(world)) {
    if (++made % PIECES_PER_TURN === 0) yield;
    const colour = COLORS[piece.kind];
    const lit = colour.map((v) => Math.min(1, v * 1.25)) as unknown as Color;
    if (isMasonry(piece.kind)) {
      box(body, corners(piece), piece.base, piece.top, colour, lit);
      box(snow, corners(piece, SNOW.overhang), piece.top, piece.top + SNOW.depth, SNOW_SIDE, SNOW_TOP);
      continue;
    }
    // Open: a post at the start of the piece, a top rail and a middle rail.
    const ground = piece.base + FOOTING;
    const middle = ground + (piece.top - ground) * 0.5;
    const rail = (centre: number): void => box(body, corners(piece), centre - BAR / 2, centre + BAR / 2, colour, lit);
    const [ax, az, bx, bz] = [piece.ax, piece.az, piece.bx, piece.bz];
    const length = Math.hypot(bx - ax, bz - az) || 1;
    const post = { ...piece, bx: ax + ((bx - ax) / length) * POST, bz: az + ((bz - az) / length) * POST, thickness: Math.min(piece.thickness, POST) };
    box(body, corners(post), piece.base, piece.top, colour, lit);
    box(body, slim(piece, BAR), piece.top - BAR, piece.top, colour, lit);
    rail(middle);
    box(snow, corners({ ...piece, thickness: Math.min(piece.thickness, BAR) }, SNOW.overhang), piece.top, piece.top + SNOW.depth, SNOW_SIDE, SNOW_TOP);
  }
  return { body, snow };
}

export const barriers: AsyncLayerFactory = async ({ scene, world }) => {
  const { body, snow } = await sliced(barrierSteps(world));
  if (!body.triangles) return {};
  const wall = new THREE.Mesh(body.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  wall.name = "barriers";
  const cap = new THREE.Mesh(snow.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: SNOW_GLOW }));
  cap.name = "barrier-snow";
  scene.add(wall, cap);
  return {
    update() {
      cap.visible = environmentOf(scene).snowCover > 0;
    },
  };
};
