/**
 * FEAT-301.5: pooled remote capsules and name labels (no edits under src/render/).
 * Simple Three.js proxies so remotes are visible without the local character rig.
 */
import * as THREE from "three";
import { MAX_VISIBLE_REMOTES, type RemoteView } from "../../net/remotePoses.ts";

const POOL = MAX_VISIBLE_REMOTES;

interface Slot {
  root: THREE.Group;
  body: THREE.Mesh;
  label: HTMLDivElement;
  inUse: boolean;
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

  sync(views: readonly RemoteView[], showLabels: boolean): void {
    for (const slot of this.slots) slot.inUse = false;
    for (let i = 0; i < views.length && i < POOL; i++) {
      const view = views[i]!;
      // Made on first use, so the scene holds no capsule bodies while nobody else is drawn.
      const slot = (this.slots[i] ??= this.makeSlot());
      slot.inUse = true;
      slot.root.visible = true;
      slot.root.position.set(view.state.position.x, view.state.position.y, view.state.position.z);
      slot.root.rotation.y = -view.state.facing;
      slot.label.textContent = view.name;
      slot.label.hidden = !(showLabels && view.showLabel);
    }
    for (const slot of this.slots) {
      if (slot.inUse) continue;
      slot.root.visible = false;
      slot.label.hidden = true;
    }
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
      slot.label.remove();
      slot.root.removeFromParent();
    }
    this.slots.length = 0;
  }

  private makeSlot(): Slot {
    const root = new THREE.Group();
    root.visible = false;
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 1.0, 3, 6),
      new THREE.MeshBasicMaterial({ color: 0x6a7a9a, transparent: true, opacity: 0.85 }),
    );
    body.position.y = 0.9;
    root.add(body);
    this.root.add(root);
    const label = document.createElement("div");
    label.className = "peer-label";
    label.hidden = true;
    this.labelHost.append(label);
    return { root, body, label, inUse: false };
  }
}
