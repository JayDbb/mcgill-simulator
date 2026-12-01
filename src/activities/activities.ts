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
import type { Vec3, WorldCollision } from "../world/types.ts";
import { createSled, SLED, stepSled, type SledBump, type SledState } from "./sled.ts";
import { createSnowballs, type Body, SNOWBALL, startPacking, startThrow, stepSnowballs, stepThrow, type SnowballState } from "./snowball.ts";
import { nearestSpot, SLED_SPOTS } from "./spots.ts";
import type { activityEnglish } from "./strings.ts";

export type ActivityMessage = keyof typeof activityEnglish;

/** How fast the camera swings round behind a moving sled, per second. */
const CAMERA_FOLLOW = 2.5;
/** One object, so the maps can tell when the pins change. */
const NO_PINS: readonly { x: number; z: number }[] = [];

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
  /** People a snowball splats on, such as remote players that are shown and ambient walkers. */
  bodies?(): readonly Body[];
}

/** "KeyL" reads as "L"; other codes are shortened. */
export function keyName(code: string | undefined): string {
  if (!code) return "—";
  return code.replace(/^(Key|Digit|Arrow)/, "").replace(/(Left|Right)$/, "");
}

const angleTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const smooth = (t: number): number => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

/** A free spot to stand beside the sled. The sled is wider than the walker, so its own spot always fits. */
export function standingSpot(sled: SledState, collision: WorldCollision): Vec3 {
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
  private bumped: SledBump | null = null;
  private readonly host: ActivityHost;

  constructor(host: ActivityHost) {
    this.host = host;
    host.input.onPress("sled", () => this.pressSled());
    host.input.onPress("snowball", () => this.pressSnowball());
  }

  get riding(): boolean {
    return this.sled !== null;
  }

  sledState(): SledState | null {
    return this.sled;
  }

  snowState(): SnowballState {
    return this.snow;
  }

  /** Whether the sled key would do something here. */
  sledOffered(): boolean {
    if (!this.host.winter()) return false;
    if (this.sled) return true;
    const player = this.host.player();
    return !this.host.sledBlocked() && !player.mounted && player.mode === "ground" &&
      nearestSpot(player.position.x, player.position.z) !== null;
  }

  snowOffered(): boolean {
    return this.host.winter() && !this.sled && !this.host.player().mounted;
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
    this.snow = { ...this.snow, hand: "empty", packed: 0 };
    this.stopping = false;
    this.bumped = null;
    this.host.orbit.yaw = spot.yaw;
    this.host.setPlayer(this.seated(player, this.sled));
  }

  pressSnowball(): void {
    if (!this.host.canAct() || !this.snowOffered()) return;
    const player = this.host.player();
    if (this.snow.hand === "ready") {
      // The arm winds up first; the ball leaves the hand when stepSnow gets to the end of it.
      this.snow = startThrow(this.snow, this.host.orbit.yaw, this.host.orbit.pitch);
    } else if (player.mode === "ground") {
      this.snow = startPacking(this.snow);
    }
  }

  private seated(player: PlayerState, sled: SledState): PlayerState {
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

  private standing(player: PlayerState, sled: SledState): PlayerState {
    return { ...this.seated(player, sled), position: standingSpot(sled, this.host.collision), anim: "idle" };
  }

  private standUp(): void {
    if (!this.sled) return;
    this.host.setPlayer(this.standing(this.host.player(), this.sled));
    this.sled = null;
    this.stopping = false;
  }

  /** One fixed step of the ride. Null when not sledding, and the walker is stepped as usual. */
  stepRide(player: PlayerState, dt: number): PlayerState | null {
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
    if (!this.host.winter()) {
      this.standUp();
      this.snow = createSnowballs();
      return;
    }
    // Riding the bike, climbing or gliding takes both hands.
    if (this.snow.hand !== "empty" && (player.mounted || (this.snow.hand === "packing" && player.mode !== "ground"))) {
      this.snow = { ...this.snow, hand: "empty", packed: 0, swing: null };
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
    this.sled = null;
    this.snow = createSnowballs();
    this.stopping = false;
    this.bumped = null;
  }

  /** The HUD prompt, or null to leave the game's own prompt in place. */
  prompt(): string | null {
    if (!this.host.winter()) return null;
    const bindings = this.host.input.getBindings();
    const keys: Record<string, string> = {
      key: keyName(bindings.sled[0]),
      push: keyName(bindings.forward[0]),
      brake: keyName(bindings.back[0]),
      left: keyName(bindings.left[0]),
      right: keyName(bindings.right[0]),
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
    if (this.snow.hand === "packing") return say("snowPacking");
    if (this.snow.hand === "ready") return say("snowReady", { key: keyName(bindings.snowball[0]) });
    if (this.sledOffered()) return `${say("sledSit")}\n${say("sledNotice")}`;
    return null;
  }

  /** Where the map marks sled spots: nowhere outside winter. */
  pins(): readonly { x: number; z: number }[] {
    return this.host.winter() ? SLED_SPOTS : NO_PINS;
  }
}
