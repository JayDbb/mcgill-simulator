/** The one 2D rendering of the world vectors, used for the ground texture, minimap and viewer. */
import type { Ring } from "../core/geometry2d.ts";
import type { TerrainGrid, WayKind, WorldData } from "../world/types.ts";

export interface MapStyle {
  background: string;
  green: string;
  pitch: string;
  building: string;
  buildingEdge: string;
  ways: Record<WayKind, { color: string; width: number }>;
  /** Optional isoline colour for terrain contours (full map parchment). */
  contours?: string;
}

export const GROUND_STYLE: MapStyle = {
  background: "#8d8a82",
  green: "#5f7d49",
  pitch: "#4f8a55",
  building: "#6f6a63",
  buildingEdge: "#5b564f",
  ways: {
    road: { color: "#55575c", width: 6 },
    path: { color: "#bdb6a8", width: 2 },
    steps: { color: "#d6cfc0", width: 2 },
  },
};

/** Working minimap disk (kept plain; ART-119.6). */
export const MAP_STYLE: MapStyle = {
  background: "#23272f",
  green: "#3c5a41",
  pitch: "#46704c",
  building: "#a89c8a",
  buildingEdge: "#e4d9c4",
  ways: {
    road: { color: "#6e7482", width: 6 },
    path: { color: "#c9c2b2", width: 1.6 },
    steps: { color: "#e8b15c", width: 1.6 },
  },
};

/** Illustrated full-map parchment (ART-119.6). Drawn for this project; not a historical facsimile. */
export const COLLEGIATE_MAP_STYLE: MapStyle = {
  background: "#f3ebdd",
  green: "#465746",
  pitch: "#3d4f3e",
  building: "#b9b1a3",
  buildingEdge: "#8f877c",
  ways: {
    road: { color: "#30383e", width: 5.5 },
    path: { color: "#7a7368", width: 1.5 },
    steps: { color: "#c4a46c", width: 1.5 },
  },
  contours: "rgb(70 87 70 / 55%)",
};

/** Burgundy marker ink for the full map only (not the 3D world accent). */
export const COLLEGIATE_MARKER = "#821e32";

export interface MapFrame {
  /** World metres at the canvas's top-left corner. +z is down, so north is up. */
  minX: number;
  minZ: number;
  pixelsPerMetre: number;
}

function trace(ctx: CanvasRenderingContext2D, line: Ring, frame: MapFrame, close: boolean): void {
  for (let i = 0; i < line.length; i += 2) {
    const x = (line[i]! - frame.minX) * frame.pixelsPerMetre;
    const y = (line[i + 1]! - frame.minZ) * frame.pixelsPerMetre;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  if (close) ctx.closePath();
}

function sampleTerrain(terrain: TerrainGrid, x: number, z: number): number {
  const col = (x - terrain.minX) / terrain.cellSize;
  const row = (z - terrain.minZ) / terrain.cellSize;
  const c0 = Math.max(0, Math.min(terrain.cols - 1, Math.floor(col)));
  const r0 = Math.max(0, Math.min(terrain.rows - 1, Math.floor(row)));
  const c1 = Math.min(terrain.cols - 1, c0 + 1);
  const r1 = Math.min(terrain.rows - 1, r0 + 1);
  const tx = col - c0;
  const tz = row - r0;
  const h00 = terrain.heights[r0 * terrain.cols + c0] ?? 0;
  const h10 = terrain.heights[r0 * terrain.cols + c1] ?? h00;
  const h01 = terrain.heights[r1 * terrain.cols + c0] ?? h00;
  const h11 = terrain.heights[r1 * terrain.cols + c1] ?? h00;
  return h00 * (1 - tx) * (1 - tz) + h10 * tx * (1 - tz) + h01 * (1 - tx) * tz + h11 * tx * tz;
}

/** Subtle isolines from the pack terrain grid (Mount Royal slope and campus relief). */
export function drawTerrainContours(
  ctx: CanvasRenderingContext2D,
  terrain: TerrainGrid,
  frame: MapFrame,
  color: string,
): void {
  const stepMetres = Math.max(terrain.cellSize * 2, 28);
  const widthM = ctx.canvas.width / frame.pixelsPerMetre;
  const depthM = ctx.canvas.height / frame.pixelsPerMetre;
  const cols = Math.max(10, Math.ceil(widthM / stepMetres));
  const rows = Math.max(10, Math.ceil(depthM / stepMetres));
  const stride = cols + 1;
  const grid = new Float32Array(stride * (rows + 1));
  let minH = Infinity;
  let maxH = -Infinity;
  for (let r = 0; r <= rows; r += 1) {
    for (let c = 0; c <= cols; c += 1) {
      const h = sampleTerrain(
        terrain,
        frame.minX + (c / cols) * widthM,
        frame.minZ + (r / rows) * depthM,
      );
      grid[r * stride + c] = h;
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;
    }
  }
  const span = maxH - minH;
  if (!(span > 2)) return;
  const interval = Math.max(2, Math.round(span / 6));
  const start = Math.ceil(minH / interval) * interval;
  const lerpEdge = (a: number, b: number, level: number): number => {
    const d = b - a;
    return Math.abs(d) < 1e-6 ? 0.5 : (level - a) / d;
  };
  // Corner bit order: SW=1, SE=2, NE=4, NW=8. Segments listed as pairs of edge ids: 0=N 1=E 2=S 3=W.
  const SEGMENTS: Record<number, number[]> = {
    1: [3, 2], 2: [2, 1], 3: [3, 1], 4: [1, 0], 5: [3, 0, 2, 1], 6: [2, 0], 7: [3, 0],
    8: [0, 3], 9: [0, 2], 10: [0, 1, 3, 2], 11: [0, 1], 12: [1, 3], 13: [1, 2], 14: [2, 3],
  };
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.75, 0.45 * frame.pixelsPerMetre);
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let level = start; level <= maxH + 1e-6; level += interval) {
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const hSW = grid[r * stride + c]!;
        const hSE = grid[r * stride + c + 1]!;
        const hNE = grid[(r + 1) * stride + c + 1]!;
        const hNW = grid[(r + 1) * stride + c]!;
        const code =
          (hSW >= level ? 1 : 0) |
          (hSE >= level ? 2 : 0) |
          (hNE >= level ? 4 : 0) |
          (hNW >= level ? 8 : 0);
        const segs = SEGMENTS[code];
        if (!segs) continue;
        const x0 = (c / cols) * ctx.canvas.width;
        const x1 = ((c + 1) / cols) * ctx.canvas.width;
        const y0 = (r / rows) * ctx.canvas.height;
        const y1 = ((r + 1) / rows) * ctx.canvas.height;
        const point = (edge: number): { x: number; y: number } => {
          if (edge === 0) return { x: x0 + (x1 - x0) * lerpEdge(hNW, hNE, level), y: y1 };
          if (edge === 1) return { x: x1, y: y0 + (y1 - y0) * lerpEdge(hSE, hNE, level) };
          if (edge === 2) return { x: x0 + (x1 - x0) * lerpEdge(hSW, hSE, level), y: y0 };
          return { x: x0, y: y0 + (y1 - y0) * lerpEdge(hSW, hNW, level) };
        };
        for (let i = 0; i < segs.length; i += 2) {
          const a = point(segs[i]!);
          const b = point(segs[i + 1]!);
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
        }
      }
    }
  }
  ctx.stroke();
  ctx.restore();
}

export function drawWorld(ctx: CanvasRenderingContext2D, world: WorldData, frame: MapFrame, style: MapStyle): void {
  ctx.fillStyle = style.background;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  for (const area of world.areas) {
    ctx.beginPath();
    for (const ring of area.rings) trace(ctx, ring, frame, true);
    ctx.fillStyle = area.kind === "pitch" ? style.pitch : style.green;
    ctx.fill("evenodd");
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const kind of ["road", "path", "steps"] as const) {
    ctx.beginPath();
    for (const way of world.ways) if (way.kind === kind) trace(ctx, way.points, frame, false);
    ctx.strokeStyle = style.ways[kind].color;
    ctx.lineWidth = style.ways[kind].width * frame.pixelsPerMetre;
    ctx.stroke();
  }
  // Isolines after greens/ways so Mount Royal reads on parchment; under building fills.
  if (style.contours) drawTerrainContours(ctx, world.terrain, frame, style.contours);
  ctx.lineWidth = Math.max(1, 0.4 * frame.pixelsPerMetre);
  for (const building of world.buildings) {
    ctx.beginPath();
    for (const ring of building.rings) trace(ctx, ring, frame, true);
    if (building.solid) {
      ctx.fillStyle = style.building;
      ctx.fill("evenodd");
    }
    ctx.strokeStyle = style.buildingEdge;
    ctx.stroke();
  }
}

/** Rasterizes a world rectangle once into a canvas whose longest side is `maxSize` pixels. */
export function rasterize(
  world: WorldData, minX: number, minZ: number, width: number, depth: number, maxSize: number, style: MapStyle,
): { canvas: HTMLCanvasElement; frame: MapFrame } {
  const pixelsPerMetre = maxSize / Math.max(width, depth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * pixelsPerMetre);
  canvas.height = Math.round(depth * pixelsPerMetre);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is not available");
  const frame = { minX, minZ, pixelsPerMetre };
  drawWorld(ctx, world, frame, style);
  return { canvas, frame };
}
