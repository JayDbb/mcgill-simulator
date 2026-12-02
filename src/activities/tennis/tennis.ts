/**
 * Tennis as the game sees it (FEAT-221): offers a game when the player stands on a court, runs it
 * from the fixed step, and reports what to draw, show and play. The rules, ball and opponent are in
 * the pure modules beside this file; this connects them to input, the HUD, sound and the world.
 * Offline, in every season. `main.ts` only steps, draws and resets it.
 */
import type { Voice } from "../../audio/ambient.ts";
import type { PlayerState } from "../../player/controller.ts";
import type { Input } from "../../player/input.ts";
import type { RacketAction } from "../../render/character/racketPose.ts";
import type { Vec3 } from "../../world/types.ts";
import { keyName } from "../activities.ts";
import { blockLayout, courtAt, courtFrame, type BlockLayout, type CourtFrame } from "./court.ts";
import { TennisGame, type GameEvent, type Mode, type Notice } from "./game.ts";
import { pointLabels } from "./scoring.ts";
import type { TennisMessage } from "./strings.ts";
import { SWING, swingProgress } from "./swing.ts";
import { voiceFor } from "./sound.ts";
import type { TennisFrame } from "./view.ts";

export interface TennisHost {
  input: Input;
  /** Where the camera looks, as a heading: the player aims with it. */
  aimYaw(): number;
  t(message: TennisMessage): string;
  player(): PlayerState;
  /** Playing, with no panel open. */
  canAct(): boolean;
  /** True while a ride, a Campus Dash run or the like rules out a game. */
  blocked(): boolean;
  play(voice: Voice): void;
}

/** How far outside the court's run-off a player may wander before the game ends. */
const LEAVE_DISTANCE = 9;

/** What browser tests read (`__sim` state, `tennis`). */
export interface TennisSnapshot {
  mode: Mode;
  phase: string;
  /** Points in the current game, then games won, as [you, AI]. */
  points: readonly [number, number];
  games: readonly [number, number];
  /** Who serves: 0 is the player. */
  server: number;
  serveNumber: number;
  rallyHits: number;
  /** The ball in the court frame, and in the world. */
  ball: Vec3;
  ballWorld: Vec3;
  /** The player's place on the court, in the court frame. */
  player: { x: number; z: number };
  swing: string;
  prompt: string | null;
}

export interface Board {
  score: string;
  games: string;
  call: string;
  visible: boolean;
}

export class Tennis {
  private game: TennisGame | null = null;
  private frame: CourtFrame | null = null;
  private baseY = 0;
  private seed = 1;
  /** The key that started the game must be let go before it can swing. */
  private armed = false;
  private readonly layout: BlockLayout = blockLayout();
  private readonly bounces: { x: number; y: number; z: number; speed: number }[] = [];
  private aim = 0;
  private opponentSwing = 0;
  private readonly host: TennisHost;

  constructor(host: TennisHost) {
    this.host = host;
    host.input.onPress("tennis", () => this.press());
    // Capture phase, so Escape leaves the game before the settings panel can open.
    window.addEventListener("keydown", (event) => {
      if (event.code !== "Escape" || !this.game || !this.host.canAct()) return;
      event.preventDefault();
      this.stop();
    }, true);
  }

  get active(): boolean {
    return this.game !== null;
  }

  inputOf(): Input {
    return this.host.input;
  }

  state(): TennisGame | null {
    return this.game;
  }

  snapshot(): TennisSnapshot | null {
    const game = this.game;
    const frame = this.frame;
    if (!game || !frame) return null;
    const p = this.host.player().position;
    const w = frame.toWorld(game.ball.pos.x, game.ball.pos.z);
    return {
      mode: game.mode,
      phase: game.phase,
      points: game.score.points,
      games: game.score.games,
      server: game.rally.server,
      serveNumber: game.rally.serveNumber,
      rallyHits: game.rallyHits,
      ball: { ...game.ball.pos },
      ballWorld: { x: w.x, y: this.baseY + game.ball.pos.y, z: w.z },
      player: frame.toCourt(p.x, p.z),
      swing: game.swing.phase,
      prompt: this.prompt(),
    };
  }

  /** The court under the player, if a game could start there. */
  offered(): boolean {
    if (this.game || this.host.blocked()) return false;
    const player = this.host.player();
    return !player.mounted && player.mode === "ground" && courtAt(this.layout, player.position.x, player.position.z) !== null;
  }

  /** The swing key was pressed: after a finished match it plays again; otherwise the swing reads the held key. */
  press(): void {
    if (!this.host.canAct()) return;
    if (this.game?.phase === "over") this.start(this.game.mode);
  }

  /** The racket held down or let go from a pointer: the same virtual key the touch Swing button uses. */
  setSwingHeld(down: boolean): void {
    this.host.input.setVirtualDown("tennis", down);
  }

  start(mode: Mode): void {
    const player = this.host.player();
    const place = courtAt(this.layout, player.position.x, player.position.z);
    if (!place) return;
    this.frame = courtFrame(this.layout, place, player.position);
    this.baseY = player.position.y;
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    this.game = new TennisGame(mode, "normal", this.seed);
    this.armed = false;
    this.bounces.length = 0;
    this.opponentSwing = 0;
    this.aim = this.host.aimYaw();
  }

  stop(): void {
    this.game = null;
    this.frame = null;
    this.bounces.length = 0;
    this.host.input.setVirtualDown("tennis", false);
  }

  reset(): void {
    this.stop();
  }

  /** One fixed step. */
  step(player: PlayerState, dt: number): void {
    const game = this.game;
    const frame = this.frame;
    if (!game || !frame) return;
    if (!this.host.canAct()) return;
    if (player.mounted || this.host.blocked() || (player.mode !== "ground" && player.mode !== "air") || courtAt(this.layout, player.position.x, player.position.z, LEAVE_DISTANCE) === null) {
      this.stop();
      return;
    }
    const down = this.host.input.isDown("tennis");
    if (!down) this.armed = true;
    this.aim = this.host.aimYaw();
    const world = { x: Math.sin(this.aim), z: -Math.cos(this.aim) };
    const facing = frame.dirToCourt(world.x, world.z);
    const at = frame.toCourt(player.position.x, player.position.z);
    this.opponentSwing = Math.max(0, this.opponentSwing - dt * 4);
    const events = game.step({ player: at, facing, down: down && this.armed }, dt);
    for (const event of events) this.react(event, frame);
  }

  private react(event: GameEvent, frame: CourtFrame): void {
    const voice = voiceFor(event);
    if (voice) this.host.play(voice);
    if (event.type === "bounce") {
      const w = frame.toWorld(event.x, event.z);
      this.bounces.push({ x: w.x, y: this.baseY, z: w.z, speed: event.speed });
    } else if (event.type === "hit" && event.by === 1) {
      this.opponentSwing = 1;
    }
  }

  /** The avatar's arms while a game is on, in the racket pose; undefined otherwise. */
  action(): RacketAction | undefined {
    const game = this.game;
    if (!game || game.swing.phase === "idle") return game ? { kind: "racket", progress: 0, follow: false } : undefined;
    return { kind: "racket", progress: swingProgress(game.swing), follow: game.swing.phase === "swinging" && game.swing.t >= SWING.contactDelay };
  }

  /** The heading the avatar is drawn at: toward the aim while winding up and swinging. */
  drawnFacing(facing: number): number {
    const game = this.game;
    return game && game.swing.phase !== "idle" ? this.aim : facing;
  }

  /** What the view draws this frame; `hand` is the avatar's right mitt. Clears the new bounces. */
  viewFrame(hand: Vec3 | null, facing: number, time: number, reducedMotion: boolean): TennisFrame {
    const game = this.game;
    const frame = this.frame;
    if (!game || !frame) {
      return { active: false, ball: null, surface: 0, opponent: null, hand: null, facing, progress: 0, bounces: [], reducedMotion, time };
    }
    const toWorld = (x: number, y: number, z: number) => {
      const w = frame.toWorld(x, z);
      return { x: w.x, y: this.baseY + y, z: w.z };
    };
    const forward = frame.dirToWorld(0, 1);
    const bounces = this.bounces.splice(0);
    return {
      active: true,
      ball: toWorld(game.ball.pos.x, game.ball.pos.y, game.ball.pos.z),
      surface: this.baseY,
      opponent: { ...toWorld(game.ai.x, 0, game.ai.z), swing: this.opponentSwing, facing: Math.atan2(forward.x, -forward.z) },
      hand,
      facing,
      progress: game.swing.phase === "idle" ? 0 : swingProgress(game.swing),
      bounces,
      reducedMotion,
      time,
    };
  }

  private say(message: TennisMessage, values: Record<string, string> = {}): string {
    const bindings = this.host.input.getBindings();
    const keys: Record<string, string> = {
      key: keyName(bindings.tennis[0]),
      interact: keyName(bindings.interact[0]),
      menu: keyName(bindings.menu[0]),
      ...values,
    };
    return this.host.t(message).replace(/\{(\w+)\}/g, (_, name: string) => keys[name] ?? "");
  }

  /** The line under the HUD: what to do now. */
  prompt(): string | null {
    const game = this.game;
    if (!game) return this.offered() ? this.say("tennisOffer") : null;
    if (game.phase === "over") return this.say(game.score.winner === 0 ? "tennisWin" : "tennisLose");
    if (game.mode === "practice") return this.say("tennisPractice", { rally: String(game.rallyHits), best: String(game.bestRally) });
    if (game.phase === "serve" && game.rally.server === 0) {
      return this.say(game.swing.phase === "charging" ? "tennisServeToss" : "tennisServe");
    }
    return this.say("tennisRally");
  }

  /** The score board. */
  board(): Board {
    const game = this.game;
    if (!game) return { score: "", games: "", call: "", visible: false };
    const [you, ai] = pointLabels(game.score);
    const practice = game.mode === "practice";
    return {
      visible: true,
      score: practice ? this.say("tennisPractice", { rally: String(game.rallyHits), best: String(game.bestRally) }) : this.say("tennisScore", { you, ai }),
      games: practice ? "" : this.say("tennisGames", { you: String(game.score.games[0]), ai: String(game.score.games[1]) }),
      call: this.call(game.notice, game),
    };
  }

  private call(notice: Notice | null, game: TennisGame): string {
    if (!notice) return "";
    const because = notice.reason && ["out", "net"].includes(notice.reason) ? ` · ${this.say(notice.reason === "out" ? "tennisOut" : "tennisNet")}` : notice.reason === "unreturned" ? ` · ${this.say("tennisAce")}` : "";
    switch (notice.kind) {
      case "serve": return this.say(notice.winner === 0 ? "tennisYourServe" : "tennisTheirServe");
      case "fault": return this.say("tennisFault");
      case "double-fault": return this.say("tennisDoubleFault");
      case "point": return this.say(notice.winner === 0 ? "tennisPointYou" : "tennisPointAi") + because;
      case "game": return this.say(notice.winner === 0 ? "tennisGameYou" : "tennisGameAi");
      case "win": return this.say("tennisWin");
      case "lose": return game.phase === "over" ? this.say("tennisLose") : "";
    }
  }
}
