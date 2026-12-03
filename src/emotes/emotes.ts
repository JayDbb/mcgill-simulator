/**
 * Emotes: wave, cheer, sit, and in winter a snow angel. Offline, and never in the way: the walker
 * keeps being simulated as usual, so any step, jump or ride simply ends the emote, and the
 * avatar's pose follows (render/character/emotePose.ts). main.ts only feeds it the player each
 * fixed step and gives the avatar what it reports.
 */
import type { Bounds } from "../core/coords.ts";
import type { PlayerState } from "../player/controller.ts";
import type { Input } from "../player/input.ts";
import type { EmoteAction, EmoteKind } from "../render/character/emotePose.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";
import type { ImprintStore } from "./imprints.ts";
import type { emoteEnglish } from "./strings.ts";
import { hintKey } from "../ui/touchHints.ts";

export type EmoteMessage = keyof typeof emoteEnglish;

export const EMOTE = {
  /** Seconds to settle into each pose; the same to get out of one. */
  enter: { wave: 0.2, cheer: 0.2, sit: 0.45, angel: 0.8 },
  exit: { wave: 0.3, cheer: 0.3, sit: 0.35, angel: 0.45 },
  /** Reduced motion: no slow lying down or getting up, just the pose. */
  still: 0.05,
  /** The short emotes end by themselves after this long; sitting and the angel wait for the player. */
  last: { wave: 2.6, cheer: 2.4 } as Partial<Record<EmoteKind, number>>,
  /** A snow angel leaves its imprint only if the player lay in the snow this long (seconds). */
  lie: 1.6,
  /** The walker being pushed this far from where the emote began ends it, in metres. */
  drift: 0.1,
  /** How long a notice stays in the prompt, in seconds. */
  notice: 2.5,
} as const;

export interface EmoteState {
  kind: EmoteKind | null;
  /** Seconds since it began. */
  time: number;
  weight: number;
  /** Getting out of it: the weight falls to zero. */
  leaving: boolean;
}

export const NO_EMOTE: EmoteState = { kind: null, time: 0, weight: 0, leaving: false };

export interface EmoteStep {
  state: EmoteState;
  /** A snow angel was just left behind. */
  stamped: boolean;
}

/** Starting the same pose twice stands up again; a different one takes over at once. */
export function startEmote(state: EmoteState, kind: EmoteKind): EmoteStep {
  if (state.kind === kind && !state.leaving && kind !== "wave" && kind !== "cheer") return endEmote(state);
  const stamped = state.kind !== null && !state.leaving && angelDone(state);
  const carry = state.kind === null ? 0 : state.weight;
  return { state: { kind, time: 0, weight: carry, leaving: false }, stamped };
}

const angelDone = (state: EmoteState): boolean => state.kind === "angel" && state.time >= EMOTE.lie;

/** Begins getting out of the pose. */
export function endEmote(state: EmoteState): EmoteStep {
  if (state.kind === null || state.leaving) return { state, stamped: false };
  return { state: { ...state, leaving: true }, stamped: angelDone(state) };
}

/** One fixed step. `cancel` is true when the walker does anything else. */
export function stepEmote(state: EmoteState, dt: number, cancel: boolean, still: boolean): EmoteStep {
  const kind = state.kind;
  if (kind === null) return { state, stamped: false };
  let next: EmoteState = { ...state, time: state.time + dt };
  let stamped = false;
  if (!next.leaving && (cancel || (EMOTE.last[kind] ?? Infinity) <= next.time)) {
    const ended = endEmote(next);
    next = ended.state;
    stamped = ended.stamped;
  }
  const seconds = still ? EMOTE.still : (next.leaving ? EMOTE.exit : EMOTE.enter)[kind];
  next.weight = Math.max(0, Math.min(1, next.weight + (next.leaving ? -dt : dt) / seconds));
  if (next.leaving && next.weight <= 0) return { state: NO_EMOTE, stamped };
  return { state: next, stamped };
}

/** The action for the avatar, or undefined with nothing to show. */
export function emoteAction(state: EmoteState, still: boolean): EmoteAction | undefined {
  if (state.kind === null || state.weight <= 0) return undefined;
  return { kind: state.kind, time: state.time, weight: state.weight, still };
}

/** "KeyL" reads as "L"; other codes are shortened. */
function keyName(code: string | undefined): string {
  if (!code) return hintKey("—");
  return hintKey(code.replace(/^(Key|Digit|Arrow)/, "").replace(/(Left|Right)$/, ""));
}

const HEIGHT = 0.3;
/** Metres from the middle of the body where the angel's wings reach, with room to spare. */
const REACH = 1.15;
/** How uneven the snow may be under a snow angel, in metres across its length. */
const LEVEL = 0.3;

/**
 * Whether there is room to lie down and sweep arms and legs: ground that is nearly level, no
 * obstacle within the wings' reach and nothing low overhead. Returns a reason when there is not.
 */
export function angelRoom(position: Vec3, facing: number, collision: WorldCollision): "ok" | "steep" | "blocked" {
  const forward = { x: Math.sin(facing), z: -Math.cos(facing) };
  const right = { x: Math.cos(facing), z: Math.sin(facing) };
  const at = (along: number, across: number): { x: number; z: number } => ({
    x: position.x + forward.x * along + right.x * across,
    z: position.z + forward.z * along + right.z * across,
  });
  const heights = [at(-0.95, 0), at(0.95, 0), at(0, -0.95), at(0, 0.95)].map((p) => collision.terrainHeight(p.x, p.z));
  if (Math.max(...heights) - Math.min(...heights) > LEVEL) return "steep";
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const direction = { x: Math.cos(angle), y: 0, z: Math.sin(angle) };
    if (collision.raycast({ x: position.x, y: position.y + HEIGHT, z: position.z }, direction, REACH)) return "blocked";
  }
  for (const [along, across] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]] as const) {
    const p = at(along, across);
    if (collision.ceiling(p.x, p.z, position.y + 0.05, position.y + 1)) return "blocked";
  }
  return "ok";
}

export interface EmoteHost {
  input: Input;
  collision: WorldCollision;
  bounds: Bounds;
  imprints: ImprintStore;
  t(message: EmoteMessage): string;
  player(): PlayerState;
  /** Playing, with no panel open. */
  canAct(): boolean;
  winter(): boolean;
  reducedMotion(): boolean;
  /** Something else has the hands or the body: the sled, a snowball in hand. */
  busy(): boolean;
}

const ACTIONS = { wave: "emoteWave", cheer: "emoteCheer", sit: "emoteSit", angel: "snowAngel" } as const;

export class Emotes {
  private state: EmoteState = NO_EMOTE;
  private origin: Vec3 | null = null;
  private notice: { message: EmoteMessage; left: number } | null = null;
  private readonly host: EmoteHost;

  constructor(host: EmoteHost) {
    this.host = host;
    for (const kind of Object.keys(ACTIONS) as EmoteKind[]) host.input.onPress(ACTIONS[kind], () => this.press(kind));
  }

  get active(): boolean {
    return this.state.kind !== null;
  }

  kind(): EmoteKind | null {
    return this.state.kind;
  }

  /** Whether the emote key would do something here. */
  offered(kind: EmoteKind): boolean {
    const player = this.host.player();
    if (player.mounted || player.mode !== "ground" || this.host.busy()) return false;
    return kind !== "angel" || this.host.winter();
  }

  press(kind: EmoteKind): void {
    if (!this.host.canAct()) return;
    if (this.state.kind === kind && !this.state.leaving) {
      this.apply(endEmote(this.state));
      return;
    }
    if (!this.offered(kind)) {
      if (kind === "angel" && !this.host.winter()) this.say("emoteNeedSnow");
      return;
    }
    const player = this.host.player();
    if (kind === "angel" && angelRoom(player.position, player.facing, this.host.collision) !== "ok") {
      this.say("emoteNoRoom");
      return;
    }
    this.origin = { ...player.position };
    this.notice = null;
    this.apply(startEmote(this.state, kind));
  }

  private say(message: EmoteMessage): void {
    this.notice = { message, left: EMOTE.notice };
  }

  private apply(step: EmoteStep): void {
    this.state = step.state;
    if (step.stamped) {
      const { position, facing } = this.host.player();
      this.host.imprints.add(position.x, position.z, facing);
    }
  }

  /** One fixed step. Call it after the walker has been stepped. */
  step(player: PlayerState, dt: number): void {
    if (this.notice && (this.notice.left -= dt) <= 0) this.notice = null;
    if (this.state.kind === null) return;
    const { input } = this.host;
    const moving = input.axis("forward", "back") !== 0 || input.axis("right", "left") !== 0 || input.isDown("jump");
    const pushed = this.origin !== null &&
      Math.hypot(player.position.x - this.origin.x, player.position.z - this.origin.z) > EMOTE.drift;
    const cancel = moving || pushed || player.mounted || player.mode !== "ground" || this.host.busy() ||
      (this.state.kind === "angel" && !this.host.winter());
    const step = stepEmote(this.state, dt, cancel, this.host.reducedMotion());
    this.state = step.state;
    if (step.stamped) {
      this.host.imprints.add(player.position.x, player.position.z, player.facing);
    }
    if (this.state.kind === null) this.origin = null;
  }

  /** What the avatar's pose should show. */
  action(): EmoteAction | undefined {
    return emoteAction(this.state, this.host.reducedMotion());
  }

  /** Drops everything, as after a teleport or a return to the title. */
  reset(): void {
    this.state = NO_EMOTE;
    this.origin = null;
    this.notice = null;
  }

  /** The HUD prompt, or null to leave the game's own prompt in place. */
  prompt(): string | null {
    if (this.notice) return this.host.t(this.notice.message);
    // Only the poses that hold need telling how to end: a wave or a cheer ends by itself.
    if ((this.state.kind === "sit" || this.state.kind === "angel") && !this.state.leaving) {
      const bindings = this.host.input.getBindings();
      return this.host.t("emoteGetUp").replace("{key}", keyName(bindings.forward[0]));
    }
    return null;
  }

  /** The keys, for the help text and the touch menu. */
  keyFor(kind: EmoteKind): string {
    return keyName(this.host.input.getBindings()[ACTIONS[kind]][0]);
  }
}
