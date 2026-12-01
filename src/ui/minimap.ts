import type { WorldData } from "../world/types.ts";
import { MapBaseRaster } from "./mapBase.ts";
import { MAP_STYLE } from "./mapDraw.ts";

/** Metres across the visible circle. */
const SPAN = 220;

/** North-up debug minimap. The base map is drawn once; frames only copy and add the marker. */
export class Minimap {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: MapBaseRaster;
  private last = "";
  private readonly canvas: HTMLCanvasElement;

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

  update(x: number, z: number, facing: number): void {
    const signature = `${x.toFixed(1)},${z.toFixed(1)},${facing.toFixed(2)}`;
    if (signature === this.last) return;
    this.last = signature;

    const { ctx, canvas, base } = this;
    const size = canvas.width;
    const scale = size / (SPAN * base.frame.pixelsPerMetre);
    const px = (x - base.frame.minX) * base.frame.pixelsPerMetre;
    const pz = (z - base.frame.minZ) * base.frame.pixelsPerMetre;
    ctx.fillStyle = MAP_STYLE.background;
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.scale(scale, scale);
    ctx.drawImage(base.source(), -px, -pz);
    ctx.restore();

    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(facing);
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fillStyle = "#ed1b2f";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
