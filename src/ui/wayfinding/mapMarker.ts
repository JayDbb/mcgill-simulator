import { PALETTE } from "../../render/tokens.ts";

export interface WaypointPin {
  x: number;
  z: number;
  name: string;
}

/** A beacon at a spot on a 2D map: a ring with a tall light beam above it. `size` is the ring radius in pixels. */
export function drawWaypointBeacon(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  const beam = ctx.createLinearGradient(0, y - size * 4, 0, y);
  beam.addColorStop(0, "rgb(255 199 116 / 0%)");
  beam.addColorStop(1, "rgb(255 199 116 / 85%)");
  ctx.fillStyle = beam;
  ctx.fillRect(x - size * 0.35, y - size * 4, size * 0.7, size * 4);
  ctx.beginPath();
  ctx.arc(x, y, size, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.warmLight;
  ctx.strokeStyle = PALETTE.deepShadow;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, size * 0.4, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.deepShadow;
  ctx.fill();
  ctx.restore();
}

/** A pointer on the edge of a map toward a waypoint that is off it. `angle` is clockwise from up. */
export function drawWaypointEdgeArrow(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.8, size * 0.7);
  ctx.lineTo(-size * 0.8, size * 0.7);
  ctx.closePath();
  ctx.fillStyle = PALETTE.warmLight;
  ctx.strokeStyle = PALETTE.deepShadow;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
