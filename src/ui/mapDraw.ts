/** The one 2D rendering of the world vectors, used for the ground texture, minimap and viewer. */
import type { Ring } from "../core/geometry2d.ts";
import type { WayKind, WorldData } from "../world/types.ts";

export interface MapStyle {
  background: string;
  green: string;
  pitch: string;
  building: string;
  buildingEdge: string;
  ways: Record<WayKind, { color: string; width: number }>;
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
