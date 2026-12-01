import type { MapBaseRaster } from "./mapBase.ts";
import { MAP_STYLE } from "./mapDraw.ts";

const MIN_ZOOM = 1;
const MAX_ZOOM = 8;

export class FullMap {
  private readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: MapBaseRaster;
  private open = false;
  private zoom = 1;
  /** World metres at the centre of the view. */
  private centreX: number;
  private centreZ: number;
  private dragging = false;
  private lastPointer = { x: 0, y: 0 };
  private player = { x: 0, z: 0, facing: 0 };
  private onClose: (() => void) | null = null;

  constructor(root: HTMLElement, base: MapBaseRaster) {
    this.root = root;
    this.base = base;
    this.canvas = root.querySelector("#full-map-canvas") as HTMLCanvasElement;
    const ctx = this.canvas.getContext("2d");
    if (!this.canvas || !ctx) throw new Error("Full map canvas is missing");
    this.ctx = ctx;
    const { minX, minZ, maxX, maxZ } = this.bounds();
    this.centreX = (minX + maxX) / 2;
    this.centreZ = (minZ + maxZ) / 2;

    root.querySelector("#full-map-close")?.addEventListener("click", () => this.hide());
    window.addEventListener("keydown", (event) => {
      if (!this.open || event.code !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      this.hide();
    });
    this.canvas.addEventListener("pointerdown", (event) => {
      this.dragging = true;
      this.lastPointer = { x: event.clientX, y: event.clientY };
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener("pointermove", (event) => {
      if (!this.dragging) return;
      const dx = event.clientX - this.lastPointer.x;
      const dy = event.clientY - this.lastPointer.y;
      this.lastPointer = { x: event.clientX, y: event.clientY };
      const metresPerPixel = this.metresPerPixel();
      this.centreX -= dx * metresPerPixel;
      this.centreZ -= dy * metresPerPixel;
      this.clampCentre();
      this.draw();
    });
    const endDrag = (event: PointerEvent): void => {
      this.dragging = false;
      if (this.canvas.hasPointerCapture(event.pointerId)) {
        this.canvas.releasePointerCapture(event.pointerId);
      }
    };
    this.canvas.addEventListener("pointerup", endDrag);
    this.canvas.addEventListener("pointercancel", endDrag);
    this.canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      const before = this.metresPerPixel();
      const factor = Math.exp(-event.deltaY * 0.0015);
      this.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.zoom * factor));
      // Zoom toward the pointer.
      const rect = this.canvas.getBoundingClientRect();
      const px = event.clientX - rect.left - rect.width / 2;
      const pz = event.clientY - rect.top - rect.height / 2;
      const after = this.metresPerPixel();
      this.centreX += px * (before - after);
      this.centreZ += pz * (before - after);
      this.clampCentre();
      this.draw();
    }, { passive: false });
  }

  onClosed(handler: () => void): void {
    this.onClose = handler;
  }

  isOpen(): boolean {
    return this.open;
  }

  show(playerX: number, playerZ: number, facing: number): void {
    this.player = { x: playerX, z: playerZ, facing };
    this.centreX = playerX;
    this.centreZ = playerZ;
    this.zoom = 2;
    this.open = true;
    this.root.hidden = false;
    this.resize();
    this.draw();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.root.hidden = true;
    this.dragging = false;
    this.onClose?.();
  }

  toggle(playerX: number, playerZ: number, facing: number): void {
    if (this.open) this.hide();
    else this.show(playerX, playerZ, facing);
  }

  setPlayer(x: number, z: number, facing: number): void {
    this.player = { x, z, facing };
    if (this.open) this.draw();
  }

  /** Zoom clamped to the SPEC 1×–8× range. */
  static clampZoom(value: number): number {
    return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
  }

  private bounds(): { minX: number; minZ: number; maxX: number; maxZ: number } {
    const { minX, minZ, pixelsPerMetre } = this.base.frame;
    return {
      minX,
      minZ,
      maxX: minX + this.base.canvas.width / pixelsPerMetre,
      maxZ: minZ + this.base.canvas.height / pixelsPerMetre,
    };
  }

  private metresPerPixel(): number {
    const { minX, maxX } = this.bounds();
    const span = (maxX - minX) / this.zoom;
    return span / this.canvas.width;
  }

  private clampCentre(): void {
    const { minX, minZ, maxX, maxZ } = this.bounds();
    const halfW = (this.canvas.width * this.metresPerPixel()) / 2;
    const halfH = (this.canvas.height * this.metresPerPixel()) / 2;
    this.centreX = Math.min(maxX - halfW, Math.max(minX + halfW, this.centreX));
    this.centreZ = Math.min(maxZ - halfH, Math.max(minZ + halfH, this.centreZ));
  }

  private resize(): void {
    const width = Math.max(320, Math.floor(window.innerWidth * 0.86));
    const height = Math.max(240, Math.floor(window.innerHeight * 0.72));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  private draw(): void {
    const { ctx, canvas, base } = this;
    const mpp = this.metresPerPixel();
    const viewW = canvas.width * mpp;
    const viewH = canvas.height * mpp;
    const left = this.centreX - viewW / 2;
    const top = this.centreZ - viewH / 2;
    const sx = (left - base.frame.minX) * base.frame.pixelsPerMetre;
    const sy = (top - base.frame.minZ) * base.frame.pixelsPerMetre;
    const sw = viewW * base.frame.pixelsPerMetre;
    const sh = viewH * base.frame.pixelsPerMetre;

    ctx.fillStyle = MAP_STYLE.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base.source(), sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    const px = (this.player.x - left) / mpp;
    const pz = (this.player.z - top) / mpp;
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(this.player.facing);
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(8, 10);
    ctx.lineTo(0, 5);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fillStyle = "#ed1b2f";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
