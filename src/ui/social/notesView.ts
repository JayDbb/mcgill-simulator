/**
 * FEAT-303.2: nearby note markers as DOM labels (no src/render/ edits).
 */
import * as THREE from "three";

export interface NoteMarker {
  id: string;
  text: string;
  x: number;
  y: number;
  z: number;
  name: string;
}

interface Slot {
  el: HTMLDivElement;
  note: NoteMarker | null;
}

const POOL = 24;
const RANGE_M = 80;

export class NotesView {
  private readonly slots: Slot[] = [];
  private readonly camera: THREE.Camera;
  private readonly projector = new THREE.Vector3();

  constructor(camera: THREE.Camera, host: HTMLElement = document.body) {
    this.camera = camera;
    for (let i = 0; i < POOL; i++) {
      const el = document.createElement("div");
      el.className = "note-marker";
      el.hidden = true;
      host.append(el);
      this.slots.push({ el, note: null });
    }
  }

  sync(notes: readonly NoteMarker[], local: { x: number; z: number }): void {
    const nearby = notes
      .map((note) => ({ note, d: Math.hypot(note.x - local.x, note.z - local.z) }))
      .filter((row) => row.d <= RANGE_M)
      .sort((a, b) => a.d - b.d)
      .slice(0, POOL);
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i]!;
      const row = nearby[i];
      if (!row) {
        slot.note = null;
        slot.el.hidden = true;
        continue;
      }
      slot.note = row.note;
      slot.el.hidden = false;
      slot.el.textContent = `${row.note.name}: ${row.note.text}`;
    }
  }

  project(width: number, height: number): void {
    for (const slot of this.slots) {
      if (!slot.note || slot.el.hidden) continue;
      this.projector.set(slot.note.x, slot.note.y + 1.2, slot.note.z);
      this.projector.project(this.camera);
      if (this.projector.z > 1) {
        slot.el.hidden = true;
        continue;
      }
      const x = (this.projector.x * 0.5 + 0.5) * width;
      const y = (-this.projector.y * 0.5 + 0.5) * height;
      slot.el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  dispose(): void {
    for (const slot of this.slots) slot.el.remove();
    this.slots.length = 0;
  }
}
