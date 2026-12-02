/**
 * One game of tennis against the AI (or a practice feeder), in the court frame (see court.ts).
 * It owns the ball, the opponent, the swing, the rally and the score. The host feeds it the
 * player's court position, facing and swing button each fixed step, and draws what it reports.
 * No Three.js and no DOM.
 */
import { aiServe, createAi, LEVELS, stepAi, type AiLevel, type AiState, type LevelName } from "./ai.ts";
import { createBall, launch, stepBall, type BallEvent, type BallState, type Vec3 } from "./ball.ts";
import { COURT } from "./court.ts";
import { mulberry32, type Rng } from "./rng.ts";
import {
  afterFault, endOf, judgeBounce, judgeDead, newRally, recordHit, serviceBox, type PointReason, type Rally, type Verdict,
} from "./rules.ts";
import { addPoint, deuceCourt, newScore, serverOf, type Score, type Side } from "./scoring.ts";
import {
  contactQuality, idleSwing, release, returnVelocity, serveVelocity, startCharge, stepSwing, type SwingState,
} from "./swing.ts";

export type Mode = "match" | "practice";
export type Phase = "serve" | "rally" | "between" | "over";

export type GameEvent =
  | { type: "toss" }
  | { type: "hit"; by: Side; power: number; quality: number; pos: Vec3 }
  | { type: "whiff" }
  | { type: "bounce"; x: number; z: number; speed: number }
  | { type: "net" }
  | { type: "fence" }
  | { type: "fault"; reason: string; second: boolean }
  | { type: "point"; winner: Side; reason: PointReason }
  | { type: "game"; winner: Side }
  | { type: "match"; winner: Side };

/** What the host tells the game each step, with positions in the court frame. */
export interface GameInput {
  player: { x: number; z: number };
  facing: { x: number; z: number };
  /** The swing button is down. */
  down: boolean;
}

export interface Notice {
  kind: "serve" | "fault" | "double-fault" | "point" | "game" | "win" | "lose";
  /** Who won the point, when it has one. */
  winner?: Side;
  reason?: PointReason;
}

const BETWEEN_SECONDS = 1.8;
const TOSS_SPEED = 5.4;
const AI_TOSS_AT = 1.0;
const AI_HIT_AT = AI_TOSS_AT + 0.53;
const RALLY_TIMEOUT = 9;

export class TennisGame {
  readonly mode: Mode;
  score: Score;
  rally: Rally;
  ball: BallState;
  ai: AiState = createAi();
  swing: SwingState = idleSwing();
  phase: Phase = "serve";
  /** The current serve's ball is still in the server's hand. */
  inHand = true;
  notice: Notice | null = null;
  /** Hits in the current rally, and the longest so far. */
  rallyHits = 0;
  bestRally = 0;
  /** What happened in the last step, for sound and effects. */
  events: GameEvent[] = [];
  private timer = 0;
  private sinceHit = 0;
  private prevDown = false;
  private player = { x: 0, z: COURT.halfLength - 1.5 };
  private facing = { x: 0, z: -1 };
  private readonly rng: Rng;
  private readonly level: AiLevel;

  constructor(mode: Mode = "match", level: LevelName = "normal", seed = 1, gamesToWin = 2) {
    this.mode = mode;
    this.level = mode === "practice" ? LEVELS.feeder : LEVELS[level];
    this.rng = mulberry32(seed);
    this.score = newScore(gamesToWin, mode === "practice" ? 1 : 0);
    this.rally = newRally(this.score.firstServer);
    this.ball = createBall();
    this.setupServe();
  }

  private get server(): Side {
    return this.mode === "practice" ? 1 : serverOf(this.score);
  }

  private deuce(): boolean {
    return deuceCourt(this.score);
  }

  /** The service box the current serve must land in. */
  box(): { zSign: 1 | -1; xSign: 1 | -1 } {
    return serviceBox(this.rally.server, this.deuce());
  }

  private setupServe(serveNumber: 1 | 2 = 1): void {
    this.phase = "serve";
    this.rally = newRally(this.server, serveNumber);
    this.inHand = true;
    this.timer = 0;
    this.sinceHit = 0;
    this.rallyHits = 0;
    this.swing = idleSwing();
    this.ai = { ...createAi(), x: this.ai.x * 0.5 };
    this.ball = createBall(this.handPosition());
    this.notice = { kind: "serve", winner: this.rally.server };
  }

  private handPosition(): Vec3 {
    if (this.rally.server === 0) {
      return { x: this.player.x + this.facing.x * 0.3, y: 1.0, z: this.player.z + this.facing.z * 0.3 };
    }
    return { x: this.ai.x + 0.3, y: 1.1, z: this.ai.z - 0.3 };
  }

  private emit(event: GameEvent): void {
    this.events.push(event);
  }

  step(input: GameInput, dt: number): GameEvent[] {
    this.events = [];
    this.player = input.player;
    this.facing = input.facing;
    const pressed = input.down && !this.prevDown;
    const released = !input.down && this.prevDown;
    this.prevDown = input.down;

    if (this.phase === "over") return this.events;

    if (this.phase === "between") {
      this.timer += dt;
      this.moveAiHome(dt);
      if (this.timer >= BETWEEN_SECONDS) this.setupServe(this.rally.serveNumber);
      this.stepBallOnly(dt);
      return this.events;
    }

    // Swing input.
    if (pressed && this.swing.phase === "idle") {
      this.swing = startCharge(this.swing);
      if (this.phase === "serve" && this.rally.server === 0 && this.inHand) {
        this.inHand = false;
        this.ball = { ...createBall(this.handPosition(), { x: 0, y: TOSS_SPEED, z: 0 }) };
        this.emit({ type: "toss" });
      }
    }
    if (released) this.swing = release(this.swing);
    this.swing = stepSwing(this.swing, dt);
    if (this.swing.contact) this.playerContact();

    // The AI's serve and its returns.
    if (this.phase === "serve" && this.rally.server === 1) this.aiServing(dt);
    if (this.inHand) this.ball = { ...this.ball, pos: this.handPosition() };
    this.runAi(dt);

    // The ball.
    this.sinceHit += dt;
    if (!this.inHand) this.advanceBall(dt);
    return this.events;
  }

  private moveAiHome(dt: number): void {
    this.ai = { ...this.ai, x: this.ai.x + (0 - this.ai.x) * Math.min(1, dt * 2), z: this.ai.z + (-COURT.halfLength + 1.5 - this.ai.z) * Math.min(1, dt * 2) };
  }

  private playerContact(): void {
    const serve = this.phase === "serve";
    const mayHit = serve ? this.rally.server === 0 && !this.inHand && this.rally.hitter === null : this.rally.hitter === 1 && this.ball.pos.z > -0.5;
    const from = this.ball.pos;
    const contact = contactQuality(this.player, from, serve);
    if (!mayHit || !contact.reached || this.ball.dead) {
      this.emit({ type: "whiff" });
      return;
    }
    const vel = serve
      ? serveVelocity(from, this.box(), this.facing, this.swing.power, contact.quality, this.rng)
      : returnVelocity(from, this.facing, endOf(0), this.swing.power, contact.quality, this.rng);
    this.ball = launch({ ...from }, vel);
    this.rally = recordHit(this.rally, 0);
    this.sinceHit = 0;
    this.rallyHits += 1;
    this.phase = "rally";
    this.notice = null;
    this.emit({ type: "hit", by: 0, power: this.swing.power, quality: contact.quality, pos: { ...from } });
  }

  private aiServing(dt: number): void {
    this.timer += dt;
    if (this.inHand && this.timer >= AI_TOSS_AT) {
      this.inHand = false;
      this.ball = createBall(this.handPosition(), { x: 0, y: TOSS_SPEED, z: 0 });
      this.emit({ type: "toss" });
    }
    if (!this.inHand && this.timer >= AI_HIT_AT && this.rally.hitter === null && !this.ball.dead) {
      const from = this.ball.pos;
      const vel = aiServe(this.box(), from, this.rally.serveNumber === 2, this.level, this.rng);
      this.ball = launch({ ...from }, vel);
      this.rally = recordHit(this.rally, 1);
      this.sinceHit = 0;
      this.rallyHits += 1;
      this.phase = "rally";
      this.notice = null;
      this.emit({ type: "hit", by: 1, power: 0.7, quality: 0.8, pos: { ...from } });
    }
  }

  private runAi(dt: number): void {
    const incoming = this.phase === "rally" && this.rally.hitter === 0 && !this.ball.dead && this.ball.vel.z < 0.5;
    const result = stepAi(this.ai, this.ball, incoming, this.player, this.level, this.rng, dt);
    this.ai = result.ai;
    if (result.hit) {
      this.ball = launch(result.hit.from, result.hit.vel);
      this.rally = recordHit(this.rally, 1);
      this.sinceHit = 0;
      this.rallyHits += 1;
      this.emit({ type: "hit", by: 1, power: 0.6, quality: 0.8, pos: { ...result.hit.from } });
    }
  }

  private stepBallOnly(dt: number): void {
    if (this.ball.dead) return;
    const r = stepBall(this.ball, dt);
    this.ball = r.ball;
    for (const e of r.events) this.relay(e);
  }

  private relay(e: BallEvent): void {
    if (e.type === "bounce") this.emit({ type: "bounce", x: e.x, z: e.z, speed: e.speed });
    else if (e.type === "net") this.emit({ type: "net" });
    else this.emit({ type: "fence" });
  }

  private advanceBall(dt: number): void {
    const r = stepBall(this.ball, dt);
    this.ball = r.ball;
    let verdict: Verdict = { type: "none" };
    for (const e of r.events) {
      this.relay(e);
      if (e.type === "bounce" && verdict.type === "none") {
        const judged = judgeBounce(this.rally, e, this.ball.bounces, this.deuce());
        this.rally = judged.rally;
        verdict = judged.verdict;
      }
    }
    if (verdict.type === "none" && (this.ball.dead || this.sinceHit > RALLY_TIMEOUT)) verdict = judgeDead(this.rally);
    if (verdict.type === "in" || verdict.type === "none") return;
    this.resolve(verdict);
  }

  private resolve(verdict: Verdict): void {
    if (verdict.type === "fault") {
      const next = afterFault(this.rally);
      const second = this.rally.serveNumber === 2;
      this.emit({ type: "fault", reason: verdict.reason, second });
      if (next.verdict.type === "point" && this.mode === "match") {
        this.notice = { kind: "double-fault", winner: next.verdict.winner, reason: "double-fault" };
        this.award(next.verdict.winner, "double-fault");
        return;
      }
      this.notice = { kind: second ? "double-fault" : "fault" };
      this.phase = "between";
      this.timer = 0;
      // Practice feeds again; a match moves to the second serve.
      this.rally = { ...this.rally, serveNumber: this.mode === "practice" ? 1 : second ? 1 : 2 };
      return;
    }
    if (verdict.type === "point") this.award(verdict.winner, verdict.reason);
  }

  private award(winner: Side, reason: PointReason): void {
    this.emit({ type: "point", winner, reason });
    this.bestRally = Math.max(this.bestRally, this.rallyHits);
    this.phase = "between";
    this.timer = 0;
    this.rally = { ...this.rally, serveNumber: 1 };
    this.notice = { kind: "point", winner, reason };
    if (this.mode === "practice") return;
    const before = this.score.games;
    this.score = addPoint(this.score, winner);
    if (this.score.winner !== null) {
      this.phase = "over";
      this.emit({ type: "game", winner });
      this.emit({ type: "match", winner: this.score.winner });
      this.notice = { kind: this.score.winner === 0 ? "win" : "lose", winner: this.score.winner };
    } else if (this.score.games[0] !== before[0] || this.score.games[1] !== before[1]) {
      this.emit({ type: "game", winner });
      this.notice = { kind: "game", winner };
    }
  }
}
