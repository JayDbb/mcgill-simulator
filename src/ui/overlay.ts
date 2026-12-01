import { toLatLon } from "../core/coords.ts";
import { stageDurations } from "../core/perf.ts";
import type { PlayerState } from "../player/controller.ts";

export interface RenderStats {
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

/** Developer overlay, toggled with Backquote. Text refreshes four times a second. */
export class DebugOverlay {
  private frames: number[] = [];
  private elapsed = 0;
  private readonly element: HTMLElement;

  constructor(element: HTMLElement) {
    this.element = element;
    // ART-110.1: start hidden so default play stays quiet.
    this.element.hidden = true;
    this.element.setAttribute("aria-hidden", "true");
  }

  toggle(): void {
    this.element.hidden = !this.element.hidden;
    this.element.setAttribute("aria-hidden", this.element.hidden ? "true" : "false");
  }

  frame(seconds: number, stats: RenderStats, player: PlayerState): void {
    this.frames.push(seconds * 1000);
    if (this.frames.length > 240) this.frames.shift();
    this.elapsed += seconds;
    if (this.elapsed < 0.25 || this.element.hidden) return;
    this.elapsed = 0;

    const sorted = [...this.frames].sort((a, b) => a - b);
    const mean = sorted.reduce((sum, v) => sum + v, 0) / sorted.length;
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]!;
    const { x, y, z } = player.position;
    const { lat, lon } = toLatLon({ x, z });
    this.element.textContent = [
      `fps ${(1000 / mean).toFixed(0)}   p95 ${p95.toFixed(1)} ms`,
      `draws ${stats.drawCalls}   tris ${stats.triangles}`,
      `geometries ${stats.geometries}   textures ${stats.textures}`,
      `x ${x.toFixed(1)}  y ${y.toFixed(1)}  z ${z.toFixed(1)}  ${player.mode}`,
      `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
      ...Object.entries(stageDurations()).map(([name, ms]) => `${name} ${ms.toFixed(0)} ms`),
    ].join("\n");
  }
}
