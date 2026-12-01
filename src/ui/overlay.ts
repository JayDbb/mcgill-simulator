import { toLatLon } from "../core/coords.ts";
import { stageDurations } from "../core/perf.ts";
import type { PlayerState } from "../player/controller.ts";

export interface RenderStats {
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

/** What the renderer is set to, and how much of the world it is showing (SPEC §12.4). */
export interface RenderState {
  quality: string;
  /** Rendered frames between shadow-map updates. */
  shadowCadence: number;
  /** Cells of the split meshes that distance culling leaves in, before the frustum test. */
  chunks: { total: number; near: number };
}

/** Bytes of JavaScript heap in use; only Chromium reports it. */
export function jsHeapBytes(source: object = performance): number | null {
  return (source as { memory?: { usedJSHeapSize?: number } }).memory?.usedJSHeapSize ?? null;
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

  /** Call once for each drawn frame, with the seconds since the one before. */
  frame(seconds: number, stats: RenderStats, player: PlayerState, state: RenderState): void {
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
    const heap = jsHeapBytes();
    this.element.textContent = [
      `fps ${(1000 / mean).toFixed(0)}   p95 ${p95.toFixed(1)} ms`,
      `draws ${stats.drawCalls}   tris ${stats.triangles}`,
      `geometries ${stats.geometries}   textures ${stats.textures}`,
      `JS heap ${heap === null ? "n/a" : `${(heap / 1048576).toFixed(0)} MiB`}`,
      `quality ${state.quality}   shadows every ${state.shadowCadence} frame(s)`,
      `world chunks ${state.chunks.near}/${state.chunks.total}`,
      `x ${x.toFixed(1)}  y ${y.toFixed(1)}  z ${z.toFixed(1)}  ${player.mode}`,
      `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
      ...Object.entries(stageDurations()).map(([name, ms]) => `${name} ${ms.toFixed(0)} ms`),
    ].join("\n");
  }
}
