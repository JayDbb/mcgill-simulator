/**
 * The winter activities as the game sees them: sledding and snowballs. Offline, and only in the
 * winter season. main.ts steps this beside the walker and draws what it reports.
 */
import type { OrbitCamera } from "../camera/orbit.ts";
import type { Bounds } from "../core/coords.ts";
import { PLAYER, type PlayerState } from "../player/controller.ts";
import type { Input } from "../player/input.ts";
import type { Seat } from "../render/character/character.ts";
import { SLED_FIT } from "../render/character/bikeFit.ts";
import type { RideMotion, SnowAction } from "../render/character/pose.ts";
import type { SkiAction } from "../render/character/skiPose.ts";
import { hintKey } from "../ui/touchHints.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";
import { createSled, SLED, stepSled, type SledBump, type SledState } from "./sled.ts";
import { createSnowballs, type Body, releaseThrow, SNOWBALL, startPacking, startThrow, stepSnowballs, stepThrow, type SnowballState } from "./snowball.ts";
import { snowToTake } from "./snowSupply.ts";
import type { SkiState } from "./ski.ts";
import { SkiRide } from "./skiRide.ts";
import { nearestSkiSpot, SKI_SPOTS } from "./skiSpots.ts";
import { nearestSpot, SLED_SPOTS } from "./spots.ts";
import type { activityEnglish } from "./strings.ts";

export type ActivityMessage = keyof typeof activityEnglish;

/** How fast the camera swings round behind a moving sled, per second. */
const CAMERA_FOLLOW = 2.5;
/** One object, so the maps can tell when the pins change. */
export interface MapPin { x: number; z: number; kind: "sled" | "ski" }
const NO_PINS: readonly MapPin[] = [];
const WINTER_PINS: readonly MapPin[] = [
  ...SLED_SPOTS.map((spot): MapPin => ({ x: spot.x, z: spot.z, kind: "sled" })),
  ...SKI_SPOTS.map((spot): MapPin => ({ x: spot.x, z: spot.z, kind: "ski" })),
];

export interface ActivityHost {
  input: Input;
  collision: WorldCollision;
  bounds: Bounds;
  orbit: OrbitCamera;
  t(message: ActivityMessage): string;
  player(): PlayerState;
  /** Puts the walker somewhere at once, without blending from the last position. */
  setPlayer(state: PlayerState): void;
  /** Playing, with no panel open. */
  canAct(): boolean;
  winter(): boolean;
  reducedMotion(): boolean;
  /** True while something else, such as a Campus Dash run, rules out the sled. */
  sledBlocked(): boolean;
  /** How much snow lies, 0 bare to 1 full cover; skis run slower without it. Omitted: full. */
  snowCover?(): number;
  /** People a snowball splats on, such as remote players that are shown and ambient walkers. */
  bodies?(): readonly Body[];
  /** The weather is snow, whatever the season. Omitted: it is not. */
  snowing?(): boolean;
  /** How much snow covers the ground where the player stands, 0 bare to 1 full. Omitted: none. */
  groundSnow?(): number;
  /** A soft sound for the snow in hand; the host plays it, and its mute setting is respected there. */
  sound?(kind: "pack" | "throw"): void;
}

/** Where the hold on the snowball action comes from. */
export type SnowHold = "key" | "primary";

/** Seconds the "no snow here" reason stays in the prompt after the player tried a snowball. */
export const NO_SNOW_HINT_SECONDS = 5;

/** "KeyL" reads as "L"; other codes are shortened. */
export function keyName(code: string | undefined): string {
  if (!code) return hintKey("—");
  return hintKey(code.replace(/^(Key|Digit|Arrow)/, "").replace(/(Left|Right)$/, ""));
}

const angleTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const smooth = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

/** A free spot to stand beside the sled. The sled is wider than the walker, so its own spot always fits. */
export function standingSpot(sled: { position: Vec3; yaw: number }, collision: WorldCollision): Vec3 {
  const { x, y, z } = sled.position;
  for (const side of [0.9, -0.9]) {
    const to = { x: x + Math.cos(sled.yaw) * side, y, z: z + Math.sin(sled.yaw) * side };
    if (collision.sweepCapsule(sled.position, to, PLAYER.radius, PLAYER.height).length) continue;
    if (collision.steepUphill?.(to.x, to.z)) continue;
    return { ...to, y: collision.surfaceHeight(to.x, to.z, y) };
  }
  return { x, y, z };
}

export class Activities {
  private sled: SledState | null = null;
  private snow: SnowballState = createSnowballs();
  /** Asked to get off while still fast: brake first. */
  private stopping = false;
  /** Seconds left of the "no snow here" reason in the prompt. */
  private noSnowHint = 0;
  private holdSource: SnowHold | null = null;
  /** The snowball key was down at the last look: its release is found in stepSnow. */
  private keyWasDown = false;
  private bumped: SledBump | null = null;
  private readonly host: ActivityHost;
  private readonly skiing: SkiRide;

  constructor(host: ActivityHost) {
    this.host = host;
    this.skiing = new SkiRide({
      input: host.input, collision: host.collision, bounds: host.bounds, orbit: host.orbit,
      reducedMotion: () => host.reducedMotion(), snowCover: () => host.snowCover?.() ?? 1,
    });
    host.input.onRelease("snowball", () => {
      if (!host.input.isDown("snowball")) this.releaseHold("key");
      this.keyWasDown = host.input.isDown("snowball");
    });
    host.input.onPress("sled", () => this.pressSled());
    host.input.onPress("snowball", () => {
      this.keyWasDown = true;
      this.pressSnowball("key");
    });
    host.input.onPress("ski", () => this.pressSki());
    // Pole taps ride beside main.ts's own jump handler, never replacing it.
    host.input.onTap("jump", () => this.skiing.tap("jump"));
    host.input.onTap("forward", () => this.skiing.tap("forward"));
  }

  /** On a sled or on skis. */
  get riding(): boolean {
    return this.sled !== null || this.skiing.active;
  }

  sledState(): SledState | null {
    return this.sled;
  }

  /** Empties the hand (the Snow fight knocked the player out); balls already in flight keep flying. */
  dropHand(): void {
    this.snow = { ...this.snow, hand: "empty", packed: 0, held: false, swing: null };
    this.holdSource = null;
  }

  snowState(): SnowballState {
    return this.snow;
  }

  /** Whether the sled key would do something here. */
  sledOffered(): boolean {
    if (!this.host.winter()) return false;
    if (this.sled) return true;
    if (this.skiing.active) return false;
    const player = this.host.player();
    return !this.host.sledBlocked() && !player.mounted && player.mode === "ground" &&
      nearestSpot(player.position.x, player.position.z) !== null;
  }

  /** There is snow to take: winter, snow weather or snow-covered ground. */
  snowAvailable(): boolean {
    return snowToTake({ winter: this.host.winter(), snowing: this.host.snowing?.() ?? false, ground: this.host.groundSnow?.() ?? 0 });
  }

  /** Whether a snowball action would do something here. */
  snowOffered(): boolean {
    return this.snowAvailable() && !this.riding && !this.host.player().mounted;
  }

  /** On foot with nothing to make a snowball of: the reason is shown and "Make it snow" offered. */
  snowMissing(): boolean {
    return !this.snowAvailable() && !this.riding && !this.host.player().mounted;
  }

  /** Seconds the reason is still shown in the prompt (after a try). */
  snowHintLeft(): number {
    return this.noSnowHint;
  }

  skiState(): SkiState | null {
    return this.skiing.state();
  }

  /** Whether the ski action (E, the menu) would do something here: put the skis on, or take them off. */
  skiOffered(): boolean {
    if (!this.host.winter()) return false;
    if (this.skiing.active) return true;
    const player = this.host.player();
    return !this.sled && !this.host.sledBlocked() && !player.mounted && player.mode === "ground" &&
      nearestSkiSpot(player.position.x, player.position.z) !== null;
  }

  /** Puts the skis on at the spot, or takes them off (braking to a stop first when fast). */
  pressSki(): void {
    if (!this.host.canAct() || !this.skiOffered()) return;
    const player = this.host.player();
    if (this.skiing.active) {
      if (this.skiing.requestStop()) this.standUp();
      return;
    }
    const spot = nearestSkiSpot(player.position.x, player.position.z)!;
    const ski = this.skiing.begin(spot);
    this.snow = { ...this.snow, hand: "empty", packed: 0, held: false };
    this.host.setPlayer({ ...this.skiOn(player, ski), position: { ...ski.position } });
  }

  /** The walker as drawn on skis: standing, facing along the skis, held where the skis are. */
  private skiOn(player: PlayerState, ski: SkiState): PlayerState {
    return {
      ...this.seated(player, ski), anim: "idle", position: { ...ski.position },
    };
  }

  /** What the avatar's body does on skis, for the pose; undefined when not skiing. */
  skiAction(): SkiAction | undefined {
    return this.skiing.action();
  }

  /** Ski tracks in the snow, packed as the bike's two wheels are; null off skis. */
  treadSamples(): Float32Array | null {
    return this.skiing.treads();
  }

  /** 0..1 how much snow the skis throw up this moment. */
  skiSpray(): number {
    return this.skiing.sprayAmount();
  }

  pressSled(): void {
    if (!this.host.canAct() || !this.sledOffered()) return;
    if (this.sled) {
      if (this.sled.speed <= SLED.standSpeed) this.standUp();
      else this.stopping = true;
      return;
    }
    const player = this.host.player();
    const spot = nearestSpot(player.position.x, player.position.z)!;
    this.sled = createSled(this.host.collision, spot.x, spot.z, spot.yaw);
    this.snow = { ...this.snow, hand: "empty", packed: 0, held: false };
    this.stopping = false;
    this.bumped = null;
    this.host.orbit.yaw = spot.yaw;
    this.host.setPlayer(this.seated(player, this.sled));
  }

  /**
   * The snowball action went down. With the key (or the menu) a tap packs and the next tap throws, as it always did;
   * holding it packs and letting go throws. The mouse's primary action is always a hold.
   */
  pressSnowball(source: SnowHold | null = null): void {
    if (!this.host.canAct()) return;
    if (!this.snowOffered()) {
      if (this.snowMissing()) this.noSnowHint = NO_SNOW_HINT_SECONDS;
      return;
    }
    const player = this.host.player();
    if (this.snow.hand === "ready" && source !== "primary") {
      // The arm winds up first; the ball leaves the hand when stepSnow gets to the end of it.
      this.snow = startThrow(this.snow, this.host.orbit.yaw, this.host.orbit.pitch);
      this.holdSource = null;
    } else if (this.snow.hand === "ready" || this.snow.hand === "packing") {
      // Pressed again while packing or holding the ball: let go to throw it.
      if (source) {
        this.snow = { ...this.snow, held: true };
        this.holdSource = source;
      }
    } else if (player.mode === "ground") {
      this.snow = startPacking(this.snow, source !== null);
      this.holdSource = source;
      if (this.snow.hand === "packing") this.host.sound?.("pack");
    }
  }

  /** The held action went down (the mouse's primary action, or a touch button held). */
  primaryDown(): void {
    this.pressSnowball("primary");
  }

  /** The held action let go: throws what is packed, a small ball for a click. */
  primaryUp(): void {
    this.releaseHold("primary");
  }

  private releaseHold(source: SnowHold): void {
    if (!this.snow.held || this.holdSource !== source) return;
    this.holdSource = null;
    // A key let go at once was a tap: the ball goes on packing and the next tap throws it.
    if (source === "key" && this.snow.hand === "packing" && this.snow.packed < SNOWBALL.tapSeconds) {
      this.snow = { ...this.snow, held: false };
      return;
    }
    const before = this.snow;
    this.snow = releaseThrow(this.snow, this.host.orbit.yaw, this.host.orbit.pitch);
    if (this.snow.hand === "throwing" && before.hand !== "throwing") this.host.sound?.("throw");
  }

  private seated(player: PlayerState, sled: { position: Vec3; yaw: number }): PlayerState {
    return {
      ...player,
      position: { ...sled.position },
      facing: sled.yaw,
      verticalSpeed: 0,
      mode: "ground",
      anim: "bike",
      rideAvailable: false,
      mounted: false,
      swingAnchor: undefined,
      charge: 0,
    };
  }

  private standing(player: PlayerState, sled: { position: Vec3; yaw: number }): PlayerState {
    return { ...this.seated(player, sled), position: standingSpot(sled, this.host.collision), anim: "idle" };
  }

  private standUp(): void {
    const ski = this.skiing.end();
    if (ski) {
      this.host.setPlayer({ ...this.seated(this.host.player(), ski), anim: "idle",
        position: standingSpot(ski, this.host.collision) });
      return;
    }
    if (!this.sled) return;
    this.host.setPlayer(this.standing(this.host.player(), this.sled));
    this.sled = null;
    this.stopping = false;
  }

  /** One fixed step of the ride. Null when not sledding, and the walker is stepped as usual. */
  stepRide(player: PlayerState, dt: number): PlayerState | null {
    if (this.skiing.active) {
      const ski = this.skiing.step(dt)!;
      if (this.skiing.stoppedForGood()) {
        this.skiing.end();
        return { ...this.seated(player, ski), anim: "idle",
          position: standingSpot(ski, this.host.collision) };
      }
      return this.skiOn(player, ski);
    }
    if (!this.sled) return null;
    const { input, orbit } = this.host;
    const drive = input.axis("forward", "back");
    this.sled = stepSled(this.sled, {
      steer: input.axis("right", "left"),
      push: !this.stopping && (drive > 0.3 || input.isDown("jump")),
      brake: this.stopping || drive < -0.3,
    }, this.host.collision, this.host.bounds, dt);
    if (this.sled.bump) this.bumped = this.sled.bump;
    else if (this.sled.speed > 1) this.bumped = null;
    // Reduced motion: the camera stays where the player put it.
    if (!this.host.reducedMotion() && this.sled.speed > 0.5) {
      orbit.yaw += angleTo(orbit.yaw, this.sled.yaw) * Math.min(1, CAMERA_FOLLOW * dt);
    }
    if (this.stopping && this.sled.speed === 0) {
      const stood = this.standing(player, this.sled);
      this.sled = null;
      this.stopping = false;
      return stood;
    }
    return this.seated(player, this.sled);
  }

  /** One fixed step of the snow in hand and in the air. Out of winter, everything is put away. */
  stepSnow(player: PlayerState, dt: number): void {
    this.noSnowHint = Math.max(0, this.noSnowHint - dt);
    if (!this.host.winter()) this.standUp();
    // The key's release: a held key packs for the throw, a tap leaves the ball packing.
    const keyDown = this.host.input.isDown("snowball");
    if (this.keyWasDown && !keyDown) this.releaseHold("key");
    this.keyWasDown = keyDown;
    // A panel opening, or the snow running out, drops what is in the hand.
    if (!this.snowAvailable() || (this.snow.held && !this.host.canAct())) {
      this.holdSource = null;
      this.snow = createSnowballs();
      return;
    }
    // Riding the bike, climbing or gliding takes both hands.
    if (this.snow.hand !== "empty" && (player.mounted || (this.snow.hand === "packing" && player.mode !== "ground"))) {
      this.snow = { ...this.snow, hand: "empty", packed: 0, held: false, swing: null };
    }
    // Balls already flying move first, so a ball let go this step starts in the hand.
    this.snow = stepSnowballs(this.snow, this.host.collision, this.host.bounds, dt, this.host.bodies?.() ?? []);
    this.snow = stepThrow(this.snow, player.position, this.host.collision, dt);
  }

  /** What the avatar's arms do with the snow: packing, holding, or the throw. Undefined when nothing. */
  snowAction(): SnowAction | undefined {
    const { hand, packed, swing } = this.snow;
    if (swing) {
      return {
        kind: "throw",
        wind: Math.min(1, swing.age / SNOWBALL.windupSeconds),
        follow: Math.max(0, (swing.age - SNOWBALL.windupSeconds) / SNOWBALL.followSeconds),
      };
    }
    if (hand === "packing") return { kind: "pack", time: packed };
    if (hand === "ready") return { kind: "hold", time: packed - SNOWBALL.packSeconds };
    return undefined;
  }

  /** Which mitt holds the ball: the snow is drawn there. */
  holding(): "both" | "right" | null {
    const { hand } = this.snow;
    return hand === "packing" ? "both" : hand === "ready" || hand === "throwing" ? "right" : null;
  }

  /** The way the avatar is drawn: turned toward the throw while it lasts, then back to its own heading. */
  drawnFacing(facing: number): number {
    const { swing } = this.snow;
    if (!swing) return facing;
    const { windupSeconds: wind, followSeconds: follow } = SNOWBALL;
    const toward = smooth(swing.age / (wind * 0.8)) * (1 - smooth((swing.age - wind - follow * 0.5) / (follow * 0.5)));
    return facing + angleTo(facing, swing.yaw) * toward;
  }

  /** For the avatar's seated pose: no throttle, so the legs hold still as when a bike coasts. */
  rideMotion(): RideMotion | undefined {
    return this.sled ? { speed: this.sled.speed, drive: 0, sled: true } : undefined;
  }

  /** How the rider is drawn: tilted with the slope and moved back to sit on the deck (the pose sits low itself). */
  seat(): Seat | undefined {
    return this.sled ? { pitch: this.sled.pitch, roll: 0, seat: 0, back: SLED_FIT.back } : undefined;
  }

  /** Drops everything, as after a teleport or a return to the title. */
  reset(): void {
    this.skiing.reset();
    this.sled = null;
    this.snow = createSnowballs();
    this.stopping = false;
    this.bumped = null;
  }

  /** The HUD prompt, or null to leave the game's own prompt in place. */
  prompt(): string | null {
    if (!this.host.winter() && !this.snowAvailable()) return null;
    const bindings = this.host.input.getBindings();
    const keys: Record<string, string> = {
      key: keyName(bindings.sled[0]),
      push: keyName(bindings.forward[0]),
      brake: keyName(bindings.back[0]),
      left: keyName(bindings.left[0]),
      right: keyName(bindings.right[0]),
      stop: keyName(bindings.interact[0]),
    };
    const say = (message: ActivityMessage, values = keys): string =>
      this.host.t(message).replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? "");
    const sled = this.sled;
    if (sled) {
      if (this.stopping) return say("sledStopping");
      if (sled.speed > 0.5) return say("sledSliding");
      if (sled.distance < 1 && !this.bumped) return say("sledReady");
      const run = say("sledRun", {
        distance: String(Math.round(sled.distance)),
        speed: String(Math.round(sled.topSpeed * 3.6)),
      });
      const reasons = { wall: "sledWall", edge: "sledEdge", cliff: "sledCliff" } as const;
      const why = this.bumped ? `${say(reasons[this.bumped])} · ` : "";
      return `${why}${run} · ${say("sledAgain")}`;
    }
    const ski = this.skiing.state();
    if (ski) {
      const cross = ski.mode === "crossCountry";
      if (this.skiing.isStopping()) return say("sledStopping");
      if (ski.fallen > 0) return say("skiFell");
      if (cross) {
        if (ski.held && ski.distance < 1) return say("skiReadyCross");
        if (ski.stamina < 0.3) return say("skiTired");
        return say(ski.speed > 0.5 ? "skiGlideCross" : "skiReadyCross");
      }
      if (ski.speed > 0.5) return say("skiDownhill");
      if (ski.distance < 1 && !this.skiing.lastBump()) return say("skiReadyDown");
      const run = say("skiRun", {
        distance: String(Math.round(ski.distance)),
        speed: String(Math.round(ski.topSpeed * 3.6)),
        falls: String(ski.falls),
      });
      return `${run} · ${say("skiAgain")}`;
    }
    if (this.snow.hand === "packing") return say(this.snow.held ? "snowHolding" : "snowPacking");
    if (this.snow.hand === "ready") return say(this.snow.held ? "snowHolding" : "snowReady", { key: keyName(bindings.snowball[0]) });
    if (this.sledOffered()) return `${say("sledSit")}\n${say("sledNotice")}`;
    if (this.skiOffered()) return `${say("skiPut")}\n${say("skiNotice")}`;
    return null;
  }

  /** Where the map marks sled spots: nowhere outside winter. */
  pins(): readonly MapPin[] {
    return this.host.winter() ? WINTER_PINS : NO_PINS;
  }
}
