import { drawSledPin } from "../activities/mapPin.ts";
import type { WorldData } from "../world/types.ts";
import { MapBaseRaster } from "./mapBase.ts";
import { MAP_STYLE } from "./mapDraw.ts";
import { PALETTE } from "../render/tokens.ts";
import { drawWaypointBeacon, drawWaypointEdgeArrow, type WaypointPin } from "./wayfinding/mapMarker.ts";

/** Metres across the visible circle. */
const SPAN = 220;
const STORAGE_KEY = "mcgill.minimap.v1";

/** Circular minimap with north-up or heading-up orientation (FEAT-105.2). */
export class Minimap {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: MapBaseRaster;
  private pins: readonly { x: number; z: number }[] = [];
  private last = "";
  private readonly canvas: HTMLCanvasElement;
  private northUp = loadNorthUp();
  private waypoint: WaypointPin | null = null;

  constructor(canvas: HTMLCanvasElement, world: WorldData, base?: MapBaseRaster) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas is not available");
    this.ctx = ctx;
    this.base = base ?? new MapBaseRaster(world, MAP_STYLE);
    void this.base.warmBitmap();
  }

  /** Shared campus raster for the full map (FEAT-105.3). */
  mapBase(): MapBaseRaster {
    return this.base;
  }

  isNorthUp(): boolean {
    return this.northUp;
  }

  setNorthUp(northUp: boolean): void {
    if (this.northUp === northUp) return;
    this.northUp = northUp;
    this.last = "";
    saveNorthUp(northUp);
  }

  /** Winter activity spots; redrawn on the next update. */
  setPins(pins: readonly { x: number; z: number }[]): void {
    if (pins === this.pins) return;
    this.pins = pins;
    this.last = "";
  }

  /** Waypoint from "Find a building"; redrawn on the next update. */
  setWaypoint(waypoint: WaypointPin | null): void {
    this.waypoint = waypoint;
    this.last = "";
  }

  update(x: number, z: number, facing: number): void {
    const signature = `${x.toFixed(1)},${z.toFixed(1)},${facing.toFixed(2)},${this.northUp ? "n" : "h"},${this.waypoint ? `${this.waypoint.x},${this.waypoint.z}` : ""}`;
    if (signature === this.last) return;
    this.last = signature;

    const { ctx, canvas, base } = this;
    const size = canvas.width;
    const scale = size / (SPAN * base.frame.pixelsPerMetre);
    const px = (x - base.frame.minX) * base.frame.pixelsPerMetre;
    const pz = (z - base.frame.minZ) * base.frame.pixelsPerMetre;
    const mapRotation = this.northUp ? 0 : -facing;

    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = MAP_STYLE.background;
    ctx.fillRect(0, 0, size, size);
    ctx.translate(size / 2, size / 2);
    ctx.rotate(mapRotation);
    ctx.scale(scale, scale);
    ctx.drawImage(base.source(), -px, -pz);
    for (const pin of this.pins) {
      const { pixelsPerMetre } = base.frame;
      drawSledPin(ctx, (pin.x - x) * pixelsPerMetre, (pin.z - z) * pixelsPerMetre, 11 / scale);
    }
    ctx.restore();

    if (this.waypoint) {
      // Screen position of the waypoint: the map is rotated by `mapRotation` about the centre.
      const metre = size / SPAN;
      const dx = (this.waypoint.x - x) * metre;
      const dz = (this.waypoint.z - z) * metre;
      const sx = dx * Math.cos(mapRotation) - dz * Math.sin(mapRotation);
      const sy = dx * Math.sin(mapRotation) + dz * Math.cos(mapRotation);
      const reach = Math.hypot(sx, sy);
      const edge = size / 2 - 16;
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.clip();
      if (reach <= edge) drawWaypointBeacon(ctx, size / 2 + sx, size / 2 + sy, 9);
      else drawWaypointEdgeArrow(ctx, size / 2 + (sx / reach) * edge, size / 2 + (sy / reach) * edge, Math.atan2(sx, -sy), 11);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(size / 2, size / 2);
    if (this.northUp) ctx.rotate(facing);
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fillStyle = PALETTE.accent;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function loadNorthUp(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return true;
    const parsed = JSON.parse(raw) as { northUp?: unknown };
    return parsed.northUp !== false;
  } catch {
    return true;
  }
}

function saveNorthUp(northUp: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ northUp }));
  } catch {
    // Orientation still applies for the session.
  }
}
