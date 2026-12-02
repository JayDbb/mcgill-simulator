/**
 * What a remote player rides or carries: sled, skis and poles, tennis racket and glider canopy.
 * Each kind is one shared InstancedMesh (one draw call) created the first time a peer needs it, and
 * hidden while nobody does, so a room with no sledders adds no draw calls. Bikes are one bike mesh
 * each (the wheels and cranks rewrite their own vertices) for at most MAX_PEER_BIKES peers.
 * The shapes are the local player's own (src/activities/view.ts, tennis/view.ts, life/bikeMesh.ts,
 * render/character/skiGear.ts).
 */
import * as THREE from "three";
import { sledGeometry } from "../../activities/view.ts";
import { racketGeometry } from "../../activities/tennis/view.ts";
import { BIKE, type BikeState } from "../../player/bike.ts";
import { createBikeMesh, syncBikeMesh } from "../../life/bikeMesh.ts";
import { gearBoxes, type SkiGearFrame } from "../../render/character/skiGear.ts";
import { PALETTE } from "../../render/tokens.ts";

/** Peers drawn with a bike mesh at once, nearest first; the rest are drawn seated without one. */
export const MAX_PEER_BIKES = 2;
const CAP = { sled: 8, racket: 8, canopy: 8, gear: 40 } as const;
const SKI_COLORS: Record<string, string> = { ski: PALETTE.accent, tip: PALETTE.deepShadow, pole: PALETTE.limestone, basket: PALETTE.deepShadow };

class Lazy {
  mesh: THREE.InstancedMesh | null = null;
  private count = 0;
  private readonly name: string;
  private readonly parent: () => THREE.Group;
  private readonly make: () => THREE.BufferGeometry;
  private readonly cap: number;
  private readonly coloured: boolean;

  constructor(name: string, parent: () => THREE.Group, make: () => THREE.BufferGeometry, cap: number, coloured: boolean) {
    this.name = name;
    this.parent = parent;
    this.make = make;
    this.cap = cap;
    this.coloured = coloured;
  }

  begin(): void {
    this.count = 0;
  }

  add(matrix: THREE.Matrix4, color?: string): void {
    if (this.count >= this.cap) return;
    if (!this.mesh) {
      const material = new THREE.MeshLambertMaterial({ vertexColors: !this.coloured, flatShading: true });
      this.mesh = new THREE.InstancedMesh(this.make(), material, this.cap);
      this.mesh.name = this.name;
      this.mesh.frustumCulled = false;
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mesh.count = 0;
      this.mesh.visible = false;
      this.parent().add(this.mesh);
    }
    this.mesh.setMatrixAt(this.count, matrix);
    if (color) this.mesh.setColorAt(this.count, new THREE.Color(color));
    this.count++;
  }

  end(): void {
    if (!this.mesh) return;
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    if (!this.mesh) return;
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
    this.mesh = null;
  }
}

function unitBox(): THREE.BufferGeometry {
  return new THREE.BoxGeometry(1, 1, 1);
}

/** A glider canopy: a thin wide wing, lit like the rest. */
function canopyGeometry(): THREE.BufferGeometry {
  const wing = new THREE.BoxGeometry(2.4, 0.05, 1.1);
  const tint = new THREE.Color(PALETTE.accent);
  const colors = new Float32Array(wing.getAttribute("position").count * 3);
  for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
  wing.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return wing;
}

const matrix = new THREE.Matrix4();
const place = new THREE.Object3D();

export class PeerGear {
  private readonly group = new THREE.Group();
  private readonly sled: Lazy;
  private readonly racket: Lazy;
  private readonly canopy: Lazy;
  private readonly gear: Lazy;
  private bikes = 0;
  private readonly host: THREE.Group;

  constructor(host: THREE.Group) {
    this.host = host;
    this.group.name = "peer-gear";
    const parent = (): THREE.Group => {
      if (!this.group.parent) this.host.add(this.group);
      return this.group;
    };
    this.sled = new Lazy("peer-sleds", parent, sledGeometry, CAP.sled, false);
    this.racket = new Lazy("peer-rackets", parent, racketGeometry, CAP.racket, false);
    this.canopy = new Lazy("peer-canopies", parent, canopyGeometry, CAP.canopy, false);
    // One mesh for every pair of skis and poles: unit boxes, scaled, with a colour each.
    this.gear = new Lazy("peer-ski-gear", parent, unitBox, CAP.gear, true);
  }

  /** Meshes created so far, for tests. */
  get created(): string[] {
    return [this.sled, this.racket, this.canopy, this.gear].flatMap((lazy) => (lazy.mesh ? [lazy.mesh.name] : []));
  }

  begin(): void {
    this.bikes = 0;
    for (const lazy of [this.sled, this.racket, this.canopy, this.gear]) lazy.begin();
  }

  end(): void {
    for (const lazy of [this.sled, this.racket, this.canopy, this.gear]) lazy.end();
  }

  addSled(feet: { x: number; y: number; z: number }, facing: number): void {
    place.position.set(feet.x, feet.y, feet.z);
    place.rotation.set(0, -facing, 0);
    place.scale.setScalar(1);
    place.updateMatrix();
    this.sled.add(place.matrix);
  }

  addCanopy(feet: { x: number; y: number; z: number }, facing: number): void {
    place.position.set(feet.x, feet.y + 2.35, feet.z);
    place.rotation.set(-0.15, -facing, 0, "YXZ");
    place.scale.setScalar(1);
    place.updateMatrix();
    this.canopy.add(place.matrix);
  }

  /** The racket in the right mitt, laid back while winding up and driven forward at contact. */
  addRacket(hand: { x: number; y: number; z: number }, facing: number, progress: number): void {
    place.position.set(hand.x, hand.y - 0.05, hand.z);
    place.rotation.set(-0.35 - progress * 1.1, -facing, 0, "YXZ");
    place.scale.setScalar(1);
    place.updateMatrix();
    this.racket.add(place.matrix);
  }

  addSkis(frame: SkiGearFrame): void {
    for (const box of gearBoxes(frame)) {
      const [ax, ay, az] = box.axes;
      matrix.makeBasis(
        new THREE.Vector3(ax.x, ax.y, ax.z).multiplyScalar(box.half.x * 2),
        new THREE.Vector3(ay.x, ay.y, ay.z).multiplyScalar(box.half.y * 2),
        new THREE.Vector3(az.x, az.y, az.z).multiplyScalar(box.half.z * 2),
      ).setPosition(box.centre.x, box.centre.y, box.centre.z);
      this.gear.add(matrix, SKI_COLORS[box.name]);
    }
  }

  /** Whether another peer may have a bike mesh this frame. */
  takeBike(): boolean {
    if (this.bikes >= MAX_PEER_BIKES) return false;
    this.bikes++;
    return true;
  }

  dispose(): void {
    for (const lazy of [this.sled, this.racket, this.canopy, this.gear]) lazy.dispose();
    this.group.removeFromParent();
  }
}

/** A peer's bike, built the first time that peer rides. */
export function makePeerBike(host: THREE.Group): THREE.Group {
  const bike = createBikeMesh();
  bike.name = "peer-bike";
  bike.visible = false;
  host.add(bike);
  return bike;
}

export function showPeerBike(mesh: THREE.Group, feet: { x: number; y: number; z: number }, yaw: number, wheelAngle: number): void {
  syncBikeMesh(mesh, {
    position: { ...feet }, yaw, pitch: 0, roll: 0, steer: 0, wheelAngle, pedalPhase: wheelAngle * 0.35,
  } as BikeState);
}

/** Radians the wheels turn for a distance rolled. */
export function wheelTurn(distance: number): number {
  return distance / BIKE.wheelRadius;
}
