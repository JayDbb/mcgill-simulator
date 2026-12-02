/**
 * The skier as the game drives it: which keys mean what, the camera, the avatar's pose, the tracks
 * the skis cut and the prompts. The physics is ski.ts; `Activities` owns one of these and main.ts
 * does not know it exists. Winter only, offline.
 */
import type { OrbitCamera } from "../camera/orbit.ts";
import type { Bounds } from "../core/coords.ts";
import type { Input } from "../player/input.ts";
import type { SkiAction, SkiStance } from "../render/character/skiPose.ts";
import type { WorldCollision } from "../world/types.ts";
import { createSki, SKI, stepSki, type SkiBump, type SkiMode, type SkiState } from "./ski.ts";
import type { SkiSpot } from "./skiSpots.ts";

/** How fast the camera swings round behind a moving skier, per second. */
const CAMERA_FOLLOW = 2.2;
/** Seconds the pose takes to settle on, and the share of a fall spent getting up. */
const SETTLE_SECONDS = 0.25;
/** Downhill, forward poles along under this speed (metres per second) and tucks above it. */
const DOWNHILL_POLING = 3;

export interface SkiHost {
  input: Input;
  collision: WorldCollision;
  bounds: Bounds;
  orbit: OrbitCamera;
  reducedMotion(): boolean;
  /** 0 bare ground to 1 full cover. */
  snowCover(): number;
}

const angleTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export class SkiRide {
  private ski: SkiState | null = null;
  /** Asked to take the skis off while still moving: brake first. */
  private stopping = false;
  private bumped: SkiBump | null = null;
  private pushDown = false;
  /** Pole taps since the last step: a key pressed and released between two steps still counts. */
  private jumpTapped = false;
  private forwardTapped = false;
  /** Seconds on the skis, for the pose to settle in. */
  private age = 0;
  private readonly host: SkiHost;

  constructor(host: SkiHost) {
    this.host = host;
  }

  /** A tap of the jump or forward key (from the key events, so a quick tap is never lost). */
  tap(which: "jump" | "forward"): void {
    if (!this.ski) return;
    if (which === "jump") this.jumpTapped = true;
    else this.forwardTapped = true;
  }

  get active(): boolean {
    return this.ski !== null;
  }

  state(): SkiState | null {
    return this.ski;
  }

  isStopping(): boolean {
    return this.stopping;
  }

  lastBump(): SkiBump | null {
    return this.bumped;
  }

  begin(spot: SkiSpot): SkiState {
    this.ski = createSki(this.host.collision, spot.x, spot.z, spot.yaw, spot.kind);
    this.stopping = false;
    this.bumped = null;
    this.pushDown = this.host.input.axis("forward", "back") > 0.3 || this.host.input.isDown("jump");
    this.age = 0;
    this.jumpTapped = this.forwardTapped = false;
    this.host.orbit.yaw = spot.yaw;
    return this.ski;
  }

  /** Takes the skis off at once (the caller has checked the skier may). */
  end(): SkiState | null {
    const was = this.ski;
    this.ski = null;
    this.stopping = false;
    return was;
  }

  /** E or the menu: stand if slow enough, else brake to a stop first. True when the skis came off now. */
  requestStop(): boolean {
    if (!this.ski) return false;
    if (this.ski.speed <= SKI.standSpeed) return true;
    this.stopping = true;
    return false;
  }

  /** One fixed step. The state to seat the walker in is built by the caller from `state()`. */
  step(dt: number): SkiState | null {
    const ski = this.ski;
    if (!ski) return null;
    const { input, orbit } = this.host;
    const drive = input.axis("forward", "back");
    const jump = input.isDown("jump");
    const forward = drive > 0.3;
    const pushNow = forward || jump;
    const jumpEdge = this.jumpTapped || (jump && !this.pushDown);
    const forwardEdge = this.forwardTapped || (forward && !this.pushDown);
    this.jumpTapped = false;
    this.forwardTapped = false;
    this.pushDown = pushNow;
    const brake = this.stopping || drive < -0.3;
    const crossCountry = ski.mode === "crossCountry";
    this.ski = stepSki(ski, {
      steer: input.axis("right", "left"),
      // Cross-country, forward is the pole key; downhill, it is the tuck and Space is a pole tap.
      tuck: !crossCountry && forward && !this.stopping,
      brake,
      start: !this.stopping && (pushNow || jumpEdge || forwardEdge),
      pole: !this.stopping && (crossCountry ? jumpEdge || forwardEdge : jumpEdge),
      // Downhill, holding forward also poles along while slow, so a fall on the flat is never a dead end.
      hold: !this.stopping && forward && (crossCountry || ski.speed < DOWNHILL_POLING),
    }, this.host.collision, this.host.bounds, dt, this.host.snowCover());
    this.age += dt;
    if (this.ski.bump) this.bumped = this.ski.bump;
    else if (this.ski.speed > 1) this.bumped = null;
    // Reduced motion: the camera stays where the player put it.
    if (!this.host.reducedMotion() && this.ski.speed > 0.5) {
      orbit.yaw += angleTo(orbit.yaw, this.ski.yaw) * Math.min(1, CAMERA_FOLLOW * dt);
    }
    return this.ski;
  }

  /** True once the skier has been asked to stop and has: the caller takes the skis off. */
  stoppedForGood(): boolean {
    return this.ski !== null && this.stopping && this.ski.speed === 0 && this.ski.fallen === 0;
  }

  /** The stance the pose shows. */
  private stance(ski: SkiState): SkiStance {
    if (ski.fallen > 0) return "fall";
    const moving = ski.speed > 0.3;
    if (moving && this.isBraking()) return "brake";
    if (ski.mode === "crossCountry") return ski.held && !moving && ski.poleClock > 2 ? "ready" : "glide";
    if (ski.tucked && ski.speed > 1) return "tuck";
    return ski.speed > 1 ? "downhill" : "ready";
  }

  private isBraking(): boolean {
    return this.stopping || this.host.input.axis("forward", "back") < -0.3;
  }

  /** What the avatar's body does on skis, or undefined when not skiing. */
  action(): SkiAction | undefined {
    const ski = this.ski;
    if (!ski) return undefined;
    // Down on the snow and getting up: the fall pose fades out over the last stretch.
    const rising = ski.fallen > 0 && ski.fallen < 0.6 ? ski.fallen / 0.6 : 1;
    return {
      stance: this.stance(ski),
      weight: Math.min(1, this.age / SETTLE_SECONDS) * rising,
      poleClock: ski.poleClock,
      poleSide: ski.poleSide,
      edge: ski.edge,
      speed: ski.speed,
      pitch: ski.pitch,
      still: this.host.reducedMotion(),
    };
  }

  /** Two ski tracks for the snow trail (the bike's two-wheel format), or null when not moving. */
  treads(): Float32Array | null {
    const ski = this.ski;
    if (!ski) return null;
    const out = new Float32Array(12);
    const strength = ski.fallen > 0 || ski.speed < 0.3 ? 0 : Math.min(1, 0.4 + ski.speed / 6);
    const { x, z } = ski.position;
    [-1, 1].forEach((side, i) => {
      out[i * 3] = x + Math.cos(ski.yaw) * side * 0.12;
      out[i * 3 + 1] = z + Math.sin(ski.yaw) * side * 0.12;
      out[i * 3 + 2] = strength;
    });
    return out;
  }

  /** Where snow is thrown up this frame: strong when carving or braking, less in a straight tuck. */
  sprayAmount(): number {
    const ski = this.ski;
    if (!ski || ski.fallen > 0 || ski.speed < 2) return 0;
    const scrub = Math.abs(ski.edge) * 0.7 + (this.isBraking() ? 0.8 : 0);
    return Math.min(1, 0.25 + scrub * 0.5 + ski.speed / 40);
  }

  reset(): void {
    this.ski = null;
    this.stopping = false;
    this.bumped = null;
  }

  /** The kind of ski a mode names, for text. */
  static noun(mode: SkiMode): "skiDownhill" | "skiCrossCountry" {
    return mode === "downhill" ? "skiDownhill" : "skiCrossCountry";
  }
}
