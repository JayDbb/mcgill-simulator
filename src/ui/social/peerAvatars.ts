/**
 * Remote players, dressed from the look code they saved.
 * The figure is the same winter-student mesh as the local avatar.
 */
import * as THREE from "three";
import { MAX_VISIBLE_REMOTES, type RemoteView } from "../../net/remotePoses.ts";
import { DEFAULT_OUTFIT, OUTFITS, type OutfitName } from "../../render/character/colorways.ts";
import { DEFAULT_LOOK, readLook, type LookOptions } from "../../render/character/look.ts";
import { emoteFree, emoteSeat, withEmote, type EmoteAction } from "../../render/character/emotePose.ts";
import { flightSeat, withFlight, type FlightAction } from "../../render/character/flightPose.ts";
import { buildFigure, type Figure } from "../../render/character/model.ts";
import { createAnimator, stepAnimator, type Animator, type RideMotion, type SnowAction } from "../../render/character/pose.ts";
import { skiSeat, withSki, type SkiAction } from "../../render/character/skiPose.ts";
import { BIKE_SEAT, SLED_FIT } from "../../render/character/bikeFit.ts";
import { mixPose } from "../../render/character/pose.ts";
import { ACTIVITY } from "../../player/poseActivity.ts";
import { makePeerBike, PeerGear, showPeerBike, wheelTurn } from "./peerGear.ts";
import type { Seat } from "../../render/character/character.ts";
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
  /** The activity code last drawn and the seconds spent in it, for looping animations. */
  activity: number;
  clock: number;
  /** Metres per second last seen, from how far the peer moved. */
  speed: number;
  /** This peer's bike mesh, made the first time it rides; wheel turn and last place for its speed. */
  bike: THREE.Group | null;
  wheel: number;
  lastX: number;
  lastZ: number;
}

const EMOTES: Record<number, EmoteAction["kind"]> = {
  [ACTIVITY.wave]: "wave",
  [ACTIVITY.cheer]: "cheer",
  [ACTIVITY.sit]: "sit",
  [ACTIVITY.angel]: "angel",
};
const THROW_SECONDS = 0.5;
const PACK_SECONDS = 1.2;

interface Shown {
  ride?: RideMotion;
  snow?: SnowAction;
  over: (pose: Animator["pose"], clip: Animator["clip"]) => Animator["pose"];
  seat?: () => Seat | undefined;
  /** The vehicle or tool drawn with the figure (peerGear.ts). */
  gear?: "sled" | "glider" | "tennis" | "ski" | "bike";
  ski?: SkiAction;
  /** Racket swing progress (racketPose.ts). */
  swing?: number;
}

/** A looping ready stance with a swing every couple of seconds: the swing itself is local, only the code is sent. */
function tennisLoop(time: number): { progress: number; follow: boolean } {
  const t = time % 2.6;
  if (t < 0.3) return { progress: -0.8 * (t / 0.3), follow: false };
  if (t < 0.45) return { progress: -0.8 + 1.8 * ((t - 0.3) / 0.15), follow: false };
  if (t < 0.9) return { progress: 1 - (t - 0.45) / 0.45, follow: true };
  return { progress: 0, follow: false };
}

/**
 * A peer's pose from its activity code: the local pose code of src/render/character/ over the decoded
 * clip. Cheap; unknown codes draw as the plain clip.
 */
function activityPose(slot: Slot, view: RemoteView, dt: number): Shown {
  const code = view.activity ?? 0;
  if (code !== slot.activity) {
    slot.activity = code;
    slot.clock = 0;
  } else slot.clock += dt;
  const time = slot.clock;
  if (code === ACTIVITY.sled) {
    return { ride: { speed: 0, drive: 0, sled: true }, over: (p) => p, gear: "sled", seat: () => ({ pitch: 0, roll: 0, seat: 0, back: SLED_FIT.back }) };
  }
  if (code === ACTIVITY.glider) return { over: (p) => p, gear: "glider" };
  if (code === ACTIVITY.tennis) {
    const swing = tennisLoop(time);
    const racket: SnowAction = { kind: "racket", progress: swing.progress, follow: swing.follow };
    return { snow: racket, over: (p) => p, gear: "tennis", swing: swing.progress };
  }
  if (code === ACTIVITY.fly) {
    const action: FlightAction = { weight: 1, pitch: Math.max(-0.6, Math.min(0.6, view.state.verticalSpeed / 40)), bank: 0, time, speed: 20 };
    return { over: (p) => withFlight(p, action), seat: () => flightSeat(action) };
  }
  if (code === ACTIVITY.skiDownhill || code === ACTIVITY.skiCrossCountry) {
    const action: SkiAction = {
      stance: code === ACTIVITY.skiDownhill ? "downhill" : "glide",
      weight: 1,
      poleClock: time % 1.2,
      poleSide: Math.floor(time / 1.2) % 2 === 0 ? 1 : -1,
      edge: 0,
      speed: 8,
      pitch: 0,
    };
    return { over: (p, clip) => (emoteFree(clip) ? withSki(p, action) : p), seat: () => skiSeat(action), gear: "ski", ski: action };
  }
  const kind = EMOTES[code];
  if (kind) {
    const action: EmoteAction = { kind, time, weight: Math.min(1, time / 0.3) };
    return { over: (p, clip) => (emoteFree(clip) ? withEmote(p, action) : p), seat: () => emoteSeat(action) };
  }
  if (code === ACTIVITY.throwing) {
    const loop = time % 1.4;
    const snow: SnowAction = { kind: "throw", wind: Math.min(1, loop / THROW_SECONDS), follow: Math.max(0, (loop - THROW_SECONDS) / 0.35) };
    return { snow, over: (p) => p };
  }
  if (code === ACTIVITY.packing) return { snow: { kind: "pack", time: time % PACK_SECONDS }, over: (p) => p };
  if (view.state.mounted) {
    const speed = slot.speed;
    return { ride: { speed, drive: speed > 0.4 ? 1 : 0 }, over: (p) => p, gear: "bike", seat: () => ({ pitch: 0, roll: 0, ...BIKE_SEAT }) };
  }
  return { over: (p) => p };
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
  private readonly gear = new PeerGear(this.root);
  private frame = 1;

  constructor(camera: THREE.Camera, labelHost: HTMLElement = document.body) {
    this.camera = camera;
    this.labelHost = labelHost;
    this.root.name = "peer-avatars";
  }

  sync(views: readonly RemoteView[], showLabels: boolean, dt = 1 / 60): void {
    const step = Math.min(0.1, Math.max(0, dt));
    for (const slot of this.slots) slot.inUse = false;
    this.gear.begin();
    for (let i = 0; i < views.length && i < POOL; i++) {
      const view = views[i]!;
      const slot = (this.slots[i] ??= this.makeSlot());
      slot.inUse = true;
      slot.id = view.id;
      slot.root.visible = true;
      slot.root.position.set(view.state.position.x, view.state.position.y, view.state.position.z);
      slot.root.rotation.y = -view.state.facing;
      this.wear(slot, view.look ?? "");
      this.measure(slot, view, step);
      const shown = activityPose(slot, view, step);
      if (typeof view.state.mode === "string") slot.animator = stepAnimator(slot.animator, view.state, step, shown.ride, shown.snow);
      slot.figure.apply(shown.over(slot.animator.pose, slot.animator.clip));
      // The figure alone tilts for flight, lying down and skiing, as the local avatar does.
      const seat = shown.seat?.();
      slot.figure.mesh.rotation.set(seat?.pitch ?? 0, seat?.twist ?? 0, seat?.roll ?? 0);
      slot.figure.mesh.position.set(0, seat?.seat ?? 0, seat?.back ?? 0).applyEuler(slot.figure.mesh.rotation);
      this.drawGear(slot, view, shown);
      slot.label.textContent = view.name;
      slot.label.hidden = !(showLabels && view.showLabel);
    }
    for (const slot of this.slots) {
      if (slot.inUse) continue;
      slot.root.visible = false;
      slot.label.hidden = true;
    }
    this.gear.end();
    for (const slot of this.slots) if (slot.bike && slot.bike.userData.shown !== this.frame) slot.bike.visible = false;
    this.frame++;
  }

  /** Speed and wheel turn from the distance the peer moved since the last draw. */
  private measure(slot: Slot, view: RemoteView, dt: number): void {
    const dx = view.state.position.x - slot.lastX;
    const dz = view.state.position.z - slot.lastZ;
    const moved = Math.hypot(dx, dz);
    const fresh = slot.lastX === Number.POSITIVE_INFINITY || moved > 5 || dt <= 0;
    slot.speed = fresh ? 0 : slot.speed + (moved / dt - slot.speed) * 0.3;
    slot.wheel += fresh ? 0 : wheelTurn(moved);
    slot.lastX = view.state.position.x;
    slot.lastZ = view.state.position.z;
  }

  /** The sled, skis, racket, canopy or bike under or in the hands of this peer, made only when first needed. */
  private drawGear(slot: Slot, view: RemoteView, shown: Shown): void {
    const feet = slot.root.position;
    const facing = view.state.facing;
    switch (shown.gear) {
      case "sled": this.gear.addSled(feet, facing); break;
      case "glider": this.gear.addCanopy(feet, facing); break;
      case "tennis":
      case "ski": {
        slot.root.updateMatrixWorld(true);
        const hand = (side: "L" | "R"): { x: number; y: number; z: number } =>
          slot.figure.mesh.getObjectByName(`elbow${side}`)!.localToWorld(new THREE.Vector3(side === "L" ? -0.01 : 0.01, -0.265, -0.005));
        if (shown.gear === "tennis") this.gear.addRacket(hand("R"), facing, shown.swing ?? 0);
        else if (shown.ski) {
          const seat = shown.seat?.();
          this.gear.addSkis({
            feet: { x: feet.x, y: feet.y, z: feet.z }, facing, pitch: seat?.pitch ?? 0, roll: seat?.roll ?? 0,
            hands: { L: hand("L"), R: hand("R") }, action: shown.ski, pose: mixPose(slot.animator.pose, slot.animator.pose, 1),
          });
        }
        break;
      }
      case "bike":
        if (this.gear.takeBike()) {
          slot.bike ??= makePeerBike(this.root);
          showPeerBike(slot.bike, feet, facing, slot.wheel);
          slot.bike.userData.shown = this.frame;
        }
        break;
      default:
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
      slot.bike?.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      });
      slot.bike?.removeFromParent();
      slot.label.remove();
      slot.root.removeFromParent();
    }
    this.slots.length = 0;
    this.gear.dispose();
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
    return { id: 0, root, figure, animator: createAnimator(), look: "", label, inUse: false, activity: 0, clock: 0, speed: 0, bike: null, wheel: 0, lastX: Number.POSITIVE_INFINITY, lastZ: 0 };
  }
}
