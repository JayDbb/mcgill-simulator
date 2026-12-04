import { drawWinterPin, pinLabelKey, type WinterPin } from "../activities/mapPin.ts";
import type { WorldData } from "../world/types.ts";
import { FocusTrap } from "./focusTrap.ts";
import type { Locale } from "./locale.ts";
import { MapBaseRaster } from "./mapBase.ts";
import { COLLEGIATE_MAP_STYLE, COLLEGIATE_MARKER } from "./mapDraw.ts";
import { placeNameAt } from "./placeLookup.ts";
import { drawWaypointBeacon, type WaypointPin } from "./wayfinding/mapMarker.ts";
import { buildPlaces, filterPlaces, type Place } from "./wayfinding/places.ts";
import { touchUi } from "./touchHints.ts";

const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
const CLICK_SLOP_PX = 6;

export class FullMap {
  private readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly placeLabel: HTMLElement;
  private readonly teleportButton: HTMLButtonElement;
  private readonly search: HTMLInputElement | null;
  private readonly results: HTMLUListElement | null;
  private readonly places: Place[];
  private readonly base: MapBaseRaster;
  private readonly world: WorldData;
  private readonly locale: Locale;
  private open = false;
  private zoom = 1;
  /** World metres at the centre of the view. */
  private centreX: number;
  private centreZ: number;
  private dragging = false;
  private moved = false;
  private lastPointer = { x: 0, y: 0 };
  private player = { x: 0, z: 0, facing: 0 };
  private marker: { x: number; z: number } | null = null;
  private waypoint: WaypointPin | null = null;
  private pins: readonly WinterPin[] = [];
  private onClose: (() => void) | null = null;
  private onTeleport: ((x: number, z: number) => boolean) | null = null;
  private readonly trap: FocusTrap;

  constructor(root: HTMLElement, world: WorldData, locale: Locale) {
    this.root = root;
    this.root.setAttribute("inert", "");
    this.trap = new FocusTrap(root);
    // Own parchment raster so the minimap disk can stay plain (ART-119.6).
    this.base = new MapBaseRaster(world, COLLEGIATE_MAP_STYLE);
    void this.base.warmBitmap();
    this.world = world;
    this.locale = locale;
    this.canvas = root.querySelector("#full-map-canvas") as HTMLCanvasElement;
    this.placeLabel = root.querySelector("#full-map-place") as HTMLElement;
    this.teleportButton = root.querySelector("#full-map-teleport") as HTMLButtonElement;
    this.search = root.querySelector("#full-map-search");
    this.results = root.querySelector("#full-map-results");
    this.places = buildPlaces(world);
    const ctx = this.canvas.getContext("2d");
    if (!this.canvas || !ctx || !this.placeLabel || !this.teleportButton) {
      throw new Error("Full map controls are missing");
    }
    this.ctx = ctx;
    const { minX, minZ, maxX, maxZ } = this.bounds();
    this.centreX = (minX + maxX) / 2;
    this.centreZ = (minZ + maxZ) / 2;

    root.querySelector("#full-map-close")?.addEventListener("click", () => this.hide());
    this.teleportButton.addEventListener("click", () => this.tryTeleport());
    this.search?.addEventListener("input", () => this.renderSearch());
    this.results?.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>("button[data-x]");
      if (!button) return;
      const x = Number(button.dataset.x);
      const z = Number(button.dataset.z);
      if (!Number.isFinite(x) || !Number.isFinite(z)) return;
      this.centreX = x;
      this.centreZ = z;
      this.marker = { x, z };
      this.setPlaceLabel(button.dataset.name ?? placeNameAt(this.world, x, z));
      this.clearSearch();
      this.clampCentre();
      this.draw();
    });
    // Capture phase so pan wins over Input (registered earlier on bubble) while the map is open.
    window.addEventListener("keydown", (event) => {
      if (!this.open || event.defaultPrevented) return;
      if (event.code === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.hide();
        return;
      }
      if (event.code === "Enter") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.tryTeleport();
        return;
      }
      // Keyboard pan/zoom alternatives to pointer drag and wheel (UX-102.2).
      const panStep = this.metresPerPixel() * 48;
      if (event.code === "ArrowLeft") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.centreX -= panStep;
        this.clampCentre();
        this.draw();
      } else if (event.code === "ArrowRight") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.centreX += panStep;
        this.clampCentre();
        this.draw();
      } else if (event.code === "ArrowUp") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.centreZ -= panStep;
        this.clampCentre();
        this.draw();
      } else if (event.code === "ArrowDown") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.centreZ += panStep;
        this.clampCentre();
        this.draw();
      } else if (event.code === "Equal" || event.code === "NumpadAdd") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.zoom = FullMap.clampZoom(this.zoom * 1.15);
        this.clampCentre();
        this.draw();
      } else if (event.code === "Minus" || event.code === "NumpadSubtract") {
        event.preventDefault();
        event.stopImmediatePropagation();
        this.zoom = FullMap.clampZoom(this.zoom / 1.15);
        this.clampCentre();
        this.draw();
      }
    }, true);
    this.canvas.addEventListener("pointerdown", (event) => {
      this.dragging = true;
      this.moved = false;
      this.lastPointer = { x: event.clientX, y: event.clientY };
      try { this.canvas.setPointerCapture(event.pointerId); } catch { /* a synthetic or already-ended pointer: dragging still works */ }
    });
    this.canvas.addEventListener("pointermove", (event) => {
      if (!this.dragging) return;
      const dx = event.clientX - this.lastPointer.x;
      const dy = event.clientY - this.lastPointer.y;
      if (Math.hypot(dx, dy) > CLICK_SLOP_PX) this.moved = true;
      this.lastPointer = { x: event.clientX, y: event.clientY };
      const metresPerPixel = this.metresPerPixel();
      this.centreX -= dx * metresPerPixel;
      this.centreZ -= dy * metresPerPixel;
      this.clampCentre();
      this.draw();
    });
    const endDrag = (event: PointerEvent): void => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.canvas.hasPointerCapture(event.pointerId)) {
        this.canvas.releasePointerCapture(event.pointerId);
      }
      if (!this.moved) this.placeMarkerAtClient(event.clientX, event.clientY);
    };
    this.canvas.addEventListener("pointerup", endDrag);
    this.canvas.addEventListener("pointercancel", endDrag);
    this.canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      const before = this.metresPerPixel();
      const factor = Math.exp(-event.deltaY * 0.0015);
      this.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.zoom * factor));
      const rect = this.canvas.getBoundingClientRect();
      const px = event.clientX - rect.left - rect.width / 2;
      const pz = event.clientY - rect.top - rect.height / 2;
      const after = this.metresPerPixel();
      this.centreX += px * (before - after);
      this.centreZ += pz * (before - after);
      this.clampCentre();
      this.draw();
    }, { passive: false });
    this.setPlaceLabel(null);
  }

  onClosed(handler: () => void): void {
    this.onClose = handler;
  }

  /** Return true when teleport succeeds so the map can close. */
  onTeleportRequest(handler: (x: number, z: number) => boolean): void {
    this.onTeleport = handler;
  }

  isOpen(): boolean {
    return this.open;
  }

  markerPosition(): { x: number; z: number } | null {
    return this.marker ? { ...this.marker } : null;
  }

  /** Waypoint from "Find a building", drawn with its name. */
  setWaypoint(waypoint: WaypointPin | null): void {
    this.waypoint = waypoint;
    if (this.open) this.draw();
  }

  /** Winter activity spots, labelled; set before the map opens. */
  setPins(pins: readonly WinterPin[]): void {
    this.pins = pins;
  }

  show(playerX: number, playerZ: number, facing: number): void {
    this.player = { x: playerX, z: playerZ, facing };
    this.centreX = playerX;
    this.centreZ = playerZ;
    this.zoom = 2;
    this.marker = null;
    this.setPlaceLabel(null);
    this.clearSearch();
    if (this.search) this.search.placeholder = this.locale.t("fullMapSearch");
    this.open = true;
    this.root.hidden = false;
    this.resize();
    this.draw();
    this.trap.activate();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.root.hidden = true;
    this.dragging = false;
    this.clearSearch();
    this.trap.deactivate();
    this.onClose?.();
  }

  private clearSearch(): void {
    if (this.search) this.search.value = "";
    if (this.results) {
      this.results.replaceChildren();
      this.results.hidden = true;
    }
  }

  private renderSearch(): void {
    if (!this.search || !this.results) return;
    const matches = filterPlaces(this.places, this.search.value, 8);
    this.results.replaceChildren(
      ...matches.map((place) => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = place.name;
        button.dataset.x = String(place.x);
        button.dataset.z = String(place.z);
        button.dataset.name = place.name;
        item.append(button);
        return item;
      }),
    );
    this.results.hidden = matches.length === 0;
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

  private placeMarkerAtClient(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const canvasX = (clientX - rect.left) * scaleX;
    const canvasY = (clientY - rect.top) * scaleY;
    const mpp = this.metresPerPixel();
    const left = this.centreX - (this.canvas.width * mpp) / 2;
    const top = this.centreZ - (this.canvas.height * mpp) / 2;
    const x = left + canvasX * mpp;
    const z = top + canvasY * mpp;
    this.marker = { x, z };
    this.setPlaceLabel(placeNameAt(this.world, x, z));
    this.draw();
  }

  private tryTeleport(): void {
    if (!this.marker || !this.onTeleport) return;
    if (this.onTeleport(this.marker.x, this.marker.z)) this.hide();
  }

  private setPlaceLabel(name: string | null): void {
    this.teleportButton.disabled = !this.marker;
    this.placeLabel.hidden = false;
    if (name) {
      this.placeLabel.textContent = name;
      delete this.placeLabel.dataset.text;
    } else {
      this.locale.setText(this.placeLabel, this.marker ? "mapMarkerPlaced" : touchUi() ? "mapPlaceHintTouch" : "mapPlaceHint");
    }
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

    ctx.fillStyle = COLLEGIATE_MAP_STYLE.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base.source(), sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    for (const pin of this.pins) {
      const x = (pin.x - left) / mpp;
      const y = (pin.z - top) / mpp;
      drawWinterPin(ctx, pin, x, y, 11);
      ctx.font = "600 14px 'Cormorant Garamond', serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#1c2226";
      ctx.fillStyle = "#faf8f3";
      const label = this.locale.t(pinLabelKey(pin));
      ctx.strokeText(label, x, y + 25);
      ctx.fillText(label, x, y + 25);
    }

    if (this.waypoint) {
      const wx = (this.waypoint.x - left) / mpp;
      const wy = (this.waypoint.z - top) / mpp;
      drawWaypointBeacon(ctx, wx, wy, 9);
      ctx.font = "600 14px 'Cormorant Garamond', serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#1c2226";
      ctx.fillStyle = "#faf8f3";
      const label = this.locale.t("wayfindMapLabel").replace("{name}", this.waypoint.name);
      ctx.strokeText(label, wx, wy + 25);
      ctx.fillText(label, wx, wy + 25);
    }

    if (this.marker) {
      const mx = (this.marker.x - left) / mpp;
      const mz = (this.marker.z - top) / mpp;
      ctx.beginPath();
      ctx.arc(mx, mz, 7, 0, Math.PI * 2);
      ctx.fillStyle = COLLEGIATE_MARKER;
      ctx.strokeStyle = "#faf8f3";
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
    }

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
    ctx.fillStyle = COLLEGIATE_MARKER;
    ctx.strokeStyle = "#faf8f3";
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
