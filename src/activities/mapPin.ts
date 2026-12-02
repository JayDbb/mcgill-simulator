/** What a map pin marks: a sled spot or a ski spot (downhill or cross-country). */
export interface WinterPin {
  x: number;
  z: number;
  kind?: "sled" | "ski";
}

/** The label key for a pin, in the locale tables. */
export function pinLabelKey(pin: WinterPin): "sledPin" | "skiPin" {
  return pin.kind === "ski" ? "skiPin" : "sledPin";
}

/** Draws the pin for its kind. */
export function drawWinterPin(ctx: CanvasRenderingContext2D, pin: WinterPin, x: number, y: number, size: number): void {
  if (pin.kind === "ski") drawSkiPin(ctx, x, y, size);
  else drawSledPin(ctx, x, y, size);
}

/** The ski spot mark: an ice-blue diamond with two crossed skis, so the shape differs from the sled's. */
export function drawSkiPin(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size, 0);
  ctx.closePath();
  ctx.fillStyle = PALETTE.snowLight;
  ctx.strokeStyle = PALETTE.deepShadow;
  ctx.lineWidth = size * 0.18;
  ctx.fill();
  ctx.stroke();
  // Two skis crossing in an X.
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = size * 0.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-size * 0.45, -size * 0.45);
  ctx.lineTo(size * 0.45, size * 0.45);
  ctx.moveTo(size * 0.45, -size * 0.45);
  ctx.lineTo(-size * 0.45, size * 0.45);
  ctx.stroke();
  ctx.restore();
}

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
