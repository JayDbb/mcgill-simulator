/**
 * Remote players, dressed from the look code they saved.
 * The figure is the same winter-student mesh as the local avatar.
 */
import * as THREE from "three";
import { MAX_VISIBLE_REMOTES, type RemoteView } from "../../net/remotePoses.ts";
import { DEFAULT_OUTFIT, OUTFITS, type OutfitName } from "../../render/character/colorways.ts";
import { DEFAULT_LOOK, readLook, type LookOptions } from "../../render/character/look.ts";
import { buildFigure, type Figure } from "../../render/character/model.ts";
import { createAnimator, stepAnimator, type Animator } from "../../render/character/pose.ts";
import { decodeLookCode } from "../characterSettings.ts";

const POOL = MAX_VISIBLE_REMOTES;
const HEAD_HEIGHT = 1.85;

interface Slot {
  id: number;
  root: THREE.Group;
  figure: Figure;
  animator: Animator;
  look: string;
  label: HTMLDivElement;
  inUse: boolean;
}

function dress(code: string): { outfit: OutfitName; look: LookOptions } {
  const decoded = decodeLookCode(code);
  if (!decoded) return { outfit: DEFAULT_OUTFIT, look: DEFAULT_LOOK };
  return { outfit: decoded.outfit, look: readLook(decoded) };
}

function dropFigure(figure: Figure): void {
  const mesh = figure.mesh;
  mesh.geometry.dispose();
  const material = mesh.material;
  if (Array.isArray(material)) for (const item of material) item.dispose();
  else material.dispose();
  mesh.removeFromParent();
}

export class PeerAvatarPool {
  readonly root = new THREE.Group();
  private readonly slots: Slot[] = [];
  private readonly labelHost: HTMLElement;
  private readonly camera: THREE.Camera;
  private readonly projector = new THREE.Vector3();

  constructor(camera: THREE.Camera, labelHost: HTMLElement = document.body) {
    this.camera = camera;
    this.labelHost = labelHost;
    this.root.name = "peer-avatars";
  }

  sync(views: readonly RemoteView[], showLabels: boolean, dt = 1 / 60): void {
    const step = Math.min(0.1, Math.max(0, dt));
    for (const slot of this.slots) slot.inUse = false;
    for (let i = 0; i < views.length && i < POOL; i++) {
      const view = views[i]!;
      const slot = (this.slots[i] ??= this.makeSlot());
      slot.inUse = true;
      slot.id = view.id;
      slot.root.visible = true;
      slot.root.position.set(view.state.position.x, view.state.position.y, view.state.position.z);
      slot.root.rotation.y = -view.state.facing;
      this.wear(slot, view.look ?? "");
      if (typeof view.state.mode === "string") slot.animator = stepAnimator(slot.animator, view.state, step);
      slot.figure.apply(slot.animator.pose);
      slot.label.textContent = view.name;
      slot.label.hidden = !(showLabels && view.showLabel);
    }
    for (const slot of this.slots) {
      if (slot.inUse) continue;
      slot.root.visible = false;
      slot.label.hidden = true;
    }
  }

  /** World point just above a drawn remote's head, for a speech line. */
  head(id: number): { x: number; y: number; z: number } | null {
    const slot = this.slots.find((item) => item.inUse && item.id === id && item.root.visible);
    if (!slot) return null;
    return { x: slot.root.position.x, y: slot.root.position.y + HEAD_HEIGHT, z: slot.root.position.z };
  }

  /** Project visible labels into screen space after the camera updates. */
  projectLabels(width: number, height: number): void {
    for (const slot of this.slots) {
      if (!slot.inUse || slot.label.hidden) continue;
      this.projector.set(slot.root.position.x, slot.root.position.y + 1.9, slot.root.position.z);
      this.projector.project(this.camera);
      if (this.projector.z > 1) {
        slot.label.hidden = true;
        continue;
      }
      const x = (this.projector.x * 0.5 + 0.5) * width;
      const y = (-this.projector.y * 0.5 + 0.5) * height;
      slot.label.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  dispose(): void {
    for (const slot of this.slots) {
      dropFigure(slot.figure);
      slot.label.remove();
      slot.root.removeFromParent();
    }
    this.slots.length = 0;
  }

  private wear(slot: Slot, code: string): void {
    if (slot.look === code) return;
    dropFigure(slot.figure);
    const dressed = dress(code);
    const figure = buildFigure(OUTFITS[dressed.outfit], dressed.look);
    slot.root.add(figure.mesh);
    slot.figure = figure;
    slot.animator = createAnimator();
    slot.look = code;
    figure.apply(slot.animator.pose);
  }

  private makeSlot(): Slot {
    const root = new THREE.Group();
    root.visible = false;
    const dressed = dress("");
    const figure = buildFigure(OUTFITS[dressed.outfit], dressed.look);
    root.add(figure.mesh);
    figure.apply(createAnimator().pose);
    this.root.add(root);
    const label = document.createElement("div");
    label.className = "peer-label";
    label.hidden = true;
    this.labelHost.append(label);
    return { id: 0, root, figure, animator: createAnimator(), look: "", label, inUse: false };
  }
}
