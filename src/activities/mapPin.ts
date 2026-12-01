/** The sled spot mark on both maps: an amber diamond with a sled on it, so the shape says it too. */
import { PALETTE } from "../render/tokens.ts";

/** Draws at (x, y); `size` is half the diamond's width in the context's units. */
export function drawSledPin(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size, 0);
  ctx.closePath();
  ctx.fillStyle = PALETTE.warmLight;
  ctx.strokeStyle = PALETTE.deepShadow;
  ctx.lineWidth = size * 0.18;
  ctx.fill();
  ctx.stroke();
  // Deck and runner.
  ctx.fillStyle = PALETTE.deepShadow;
  ctx.fillRect(-size * 0.45, -size * 0.18, size * 0.9, size * 0.18);
  ctx.fillRect(-size * 0.5, size * 0.18, size, size * 0.14);
  ctx.restore();
}
