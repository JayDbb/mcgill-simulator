/**
 * Mapped walls, fences and railings as short upright boxes. Rendering and collision both take
 * their pieces from `barrierPieces`, so what is drawn is what blocks, to the millimetre.
 *
 * Long runs are cut into pieces so that each stands on its own stretch of ground: a wall on a
 * slope steps up with the terrain instead of floating over its low end or sinking at its high end.
 */
import { sampleTerrain } from "./terrain.ts";
import type { Barrier, BarrierKind, WorldData } from "./types.ts";

/** Longest piece along a run, in metres. */
export const PIECE_LENGTH = 2;

/** How thick each kind is, in metres. Ours: OSM maps only the centre line. */
export const BARRIER_THICKNESS: Readonly<Record<BarrierKind, number>> = { wall: 0.3, retaining: 0.4, fence: 0.1, railing: 0.07 };

/** A retaining wall stands at least this far above the ground on its high side. */
export const COPING = 0.4;
/** Footing: how far a piece reaches below its lowest ground. */
export const FOOTING = 0.3;
/** How far to each side of the line the ground is read for a retaining wall. */
const SIDE_REACH = 0.8;

export interface BarrierPiece {
  /** The run the piece belongs to. */
  id: string;
  kind: BarrierKind;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  thickness: number;
  base: number;
  top: number;
}

/** Whether the kind is solid masonry, which the player can land on and the camera cannot see through. */
export const isMasonry = (kind: BarrierKind): boolean => kind === "wall" || kind === "retaining";

function extent(world: WorldData, barrier: Barrier, ax: number, az: number, bx: number, bz: number): { base: number; top: number } {
  const length = Math.hypot(bx - ax, bz - az);
  const nx = length === 0 ? 0 : -(bz - az) / length;
  const nz = length === 0 ? 0 : (bx - ax) / length;
  // Terrain is straight between grid lines and diagonals, so dense samples along the piece find its extremes.
  const count = Math.max(2, Math.ceil(length / 0.25));
  let centreHigh = -Infinity;
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = ax + (bx - ax) * t;
    const z = az + (bz - az) * t;
    const h = sampleTerrain(world.terrain, x, z);
    centreHigh = Math.max(centreHigh, h);
    low = Math.min(low, h);
    high = Math.max(high, h);
    if (barrier.kind === "retaining") {
      for (const side of [-SIDE_REACH, SIDE_REACH]) {
        const s = sampleTerrain(world.terrain, x + nx * side, z + nz * side);
        low = Math.min(low, s);
        high = Math.max(high, s);
      }
    }
  }
  const top = barrier.kind === "retaining"
    ? Math.max(high + COPING, low + barrier.height)
    : centreHigh + barrier.height;
  return { base: low - FOOTING, top };
}

const cache = new WeakMap<WorldData, readonly BarrierPiece[]>();

/**
 * Plaza railings around the Queen Victoria statue (FEAT-215.4). The hand-built pedestal
 * occupies the same metres; drawing the OSM rails clips thin bars through the bronze.
 */
const OMIT_BARRIER_WAYS = ["way/143873194", "way/143873204"] as const;

/** The pieces of every barrier in the world, in pack order. The same array for the same world. */
export function barrierPieces(world: WorldData): readonly BarrierPiece[] {
  const found = cache.get(world);
  if (found) return found;
  const pieces: BarrierPiece[] = [];
  for (const barrier of world.barriers ?? []) {
    if (OMIT_BARRIER_WAYS.some((id) => barrier.id.startsWith(id))) continue;
    const p = barrier.points;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const [ax, az, bx, bz] = [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
      const parts = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / PIECE_LENGTH - 1e-9));
      for (let k = 0; k < parts; k++) {
        const [x0, z0, x1, z1] = [0, 1].flatMap((end) => {
          const t = (k + end) / parts;
          return [ax + (bx - ax) * t, az + (bz - az) * t];
        }) as [number, number, number, number];
        pieces.push({
          id: barrier.id, kind: barrier.kind, ax: x0, az: z0, bx: x1, bz: z1,
          thickness: BARRIER_THICKNESS[barrier.kind], ...extent(world, barrier, x0, z0, x1, z1),
        });
      }
    }
  }
  cache.set(world, pieces);
  return pieces;
}

/** The footprint of a piece: a rectangle along it, `thickness` wide. */
export function pieceRing(piece: BarrierPiece): Float32Array {
  const length = Math.hypot(piece.bx - piece.ax, piece.bz - piece.az) || 1;
  const hx = (-(piece.bz - piece.az) / length) * (piece.thickness / 2);
  const hz = ((piece.bx - piece.ax) / length) * (piece.thickness / 2);
  return Float32Array.of(
    piece.ax + hx, piece.az + hz, piece.bx + hx, piece.bz + hz, piece.bx - hx, piece.bz - hz, piece.ax - hx, piece.az - hz,
  );
}
