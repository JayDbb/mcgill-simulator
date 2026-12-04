/**
 * The Snow fight mode, wired (FEAT-226): the switch, the opponents (campus students), their snowballs, hits
 * both ways, knock-out and respawn. Off until the player turns it on; nothing here is blood or violence, only
 * snow. The rules are in rules.ts and the opponent behaviour in opponents.ts (both pure); this class is the
 * glue that main.ts builds once. It reads the player's own snowballs from `activities` and never changes them,
 * except to empty the hand when the player is snowed under.
 */
import type { Bounds } from "../core/coords.ts";
import type { SnowballState, Ball, Body } from "../activities/snowball.ts";
import { createSnowballs, SNOWBALL, stepSnowballs } from "../activities/snowball.ts";
import { PLAYER, teleportPlayer, type PlayerState } from "../player/controller.ts";
import type { WorldCollision } from "../world/types.ts";
import {
  chooseRecruits, collisionLine, collisionMover, createOpponent, hitOpponent, OPPONENTS, stepOpponent,
  type Difficulty, type Opponent, type OpponentEnv,
} from "./opponents.ts";
import { damageForSize, FIGHT, FightRules, respawnPoint, type ScoreStorage, type Scoreboard } from "./rules.ts";

export type FightSound = "throw" | "hit" | "splat" | "knockout" | "respawn";

export interface FightHost {
  collision: WorldCollision;
  bounds: Bounds;
  player(): PlayerState;
  setPlayer(state: PlayerState): void;
  /** The fight may run now: in the game, on foot, no flight, no photo mode, no panel. */
  running(): boolean;
  /** Ambient students that can be recruited (index into the walker list, feet position). */
  students(): ReadonlyArray<{ index: number; x: number; z: number }>;
  /** The player's own snowballs (read only). */
  playerSnow(): SnowballState;
  /** Empties the player's hand (knocked out). */
  dropHand(): void;
  /** Camera yaw, so the hit indicator is relative to the view. */
  cameraYaw(): number;
  sound(kind: FightSound): void;
  storage?: ScoreStorage | null;
  seed?: number;
}

/** What the HUD draws. */
export interface FightHud {
  on: boolean;
  /** Whether the fight is running (false while paused: flight, photo, a panel). */
  live: boolean;
  hp: number;
  maxHp: number;
  snowedUnder: boolean;
  /** Seconds of the knock-out left. */
  snowedLeft: number;
  /** Seconds of protection left (0 when none). */
  grace: number;
  /** 0..1 of the screen splat, fading from 1 on a hit. */
  flash: number;
  /** Where the last hit came from relative to the view, radians, 0 = ahead, positive = to the right. */
  hitAngle: number;
  /** 0..1 of the hit direction indicator. */
  hitIndicator: number;
  score: Scoreboard;
  difficulty: Difficulty;
  opponents: number;
  /** Seconds of calm left before the students come (the tip shows meanwhile). */
  calm: number;
}

const FLASH_SECONDS = 0.9;
const HIT_INDICATOR_SECONDS = 1.2;
const RECRUIT_EVERY = 1;
const TARGET: Record<Difficulty, number> = { easy: 3, normal: 5 };
/** Seconds of calm after the fight starts, before students show up and the tip is shown. */
export const CALM_SECONDS = 20;
/** Owner decision 2026-12-02: offline snow fight is ON by default in snowy weather. Set to false to reverse. */
export const SNOW_FIGHT_DEFAULT_ON = true;
const PREF_KEY = "mcgill.snowfight";

export class SnowFight {
  readonly rules: FightRules;
  difficulty: Difficulty = "easy";
  private on = false;
  /** Online (FEAT-307): the server decides hits, health and respawn for everyone in the room; no students, no local damage. */
  private onlineMode = false;
  private manual = false;
  private preferred = SNOW_FIGHT_DEFAULT_ON;
  private calm = 0;
  private live = false;
  private opponents: Opponent[] = [];
  private enemy: SnowballState = createSnowballs();
  private lastPlayerBalls: readonly Ball[] = [];
  private flash = 0;
  private hitAngle = 0;
  private hitIndicator = 0;
  private recruitIn = 0;
  private nextId = 1;
  private rng: () => number;
  private readonly host: FightHost;
  private readonly move: OpponentEnv["move"];
  private readonly line: OpponentEnv["clearLine"];

  constructor(host: FightHost) {
    this.host = host;
    this.rules = new FightRules(host.storage ?? null);
    try {
      const saved = host.storage?.getItem(PREF_KEY);
      if (saved === "0") this.preferred = false;
      else if (saved === "1") this.preferred = true;
    } catch { /* storage unavailable: keep the default */ }
    let s = (host.seed ?? 20261202) >>> 0;
    this.rng = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    this.move = collisionMover(host.collision);
    this.line = collisionLine(host.collision);
  }

  isOn(): boolean { return this.on; }

  /** Whether the player wants the fight (remembered); the default is SNOW_FIGHT_DEFAULT_ON. */
  isPreferred(): boolean { return this.preferred; }

  /** The player's own choice (quick menu, settings): remembered, and it also overrides the online opt-out. Online the server's fight is always on (mute fights to opt out). */
  choose(on: boolean): void {
    this.preferred = on;
    this.manual = on;
    try { this.host.storage?.setItem(PREF_KEY, on ? "1" : "0"); } catch { /* ignore */ }
    this.setOn(on);
  }

  /** Called every frame: the fight follows the weather by default, and stays off online unless chosen. */
  auto(snowy: boolean, online: boolean): void {
    if (this.onlineMode) return;
    if (this.on) {
      if (!this.manual && (!snowy || online || !this.preferred)) this.setOn(false);
      return;
    }
    if (this.preferred && snowy && !online && this.host.running()) this.setOn(true);
  }

  setOn(on: boolean): void {
    // Online the fight stays on until `online(false)`: a teleport or the quick menu cannot switch the server's fight off.
    if (on === this.on || (this.onlineMode && !on)) return;
    this.on = on;
    this.opponents = [];
    this.enemy = createSnowballs();
    this.flash = 0;
    this.hitIndicator = 0;
    this.recruitIn = 0;
    this.calm = on ? (this.manual ? 5 : CALM_SECONDS) : 0;
    this.rules.reset();
    this.lastPlayerBalls = [];
  }

  toggle(): void { this.setOn(!this.on); }

  inOnline(): boolean { return this.onlineMode; }

  /**
   * Online fights on or off (the caller says so every frame): on, the player starts with full health and the
   * start protection, the students go home and the server takes over; off, the offline rules decide again.
   */
  online(on: boolean): void {
    if (on === this.onlineMode) return;
    this.onlineMode = false;
    this.setOn(false);
    if (!on) return;
    this.onlineMode = true;
    this.setOn(true);
    this.calm = 0;
    this.rules.player = { ...this.rules.player, grace: FIGHT.respawnGrace };
  }

  /** The server decided a ball hit the player. */
  serverHit(by: string, damage: number, hp: number, from: number): void {
    if (!this.onlineMode) return;
    this.rules.serverHit(by, damage, hp, from);
    this.flash = 1;
    this.hitIndicator = 1;
    const relative = from - this.host.cameraYaw();
    this.hitAngle = Math.atan2(Math.sin(relative), Math.cos(relative));
    this.host.sound("hit");
  }

  serverKnockout(by: string): void {
    if (!this.onlineMode) return;
    this.rules.serverKnockout(by);
    this.host.sound("knockout");
    this.host.dropHand();
  }

  /** The server stood the player up where they fell, at full health and protected. */
  serverRespawn(x: number, z: number): void {
    if (!this.onlineMode) return;
    this.rules.serverRespawn(x, z);
    this.host.sound("respawn");
  }

  /** The server says the player's ball hit a peer. */
  serverLanded(target: string, damage: number, from: number, hp: number): void {
    if (!this.onlineMode) return;
    this.rules.landedOnPeer(target, damage, from, hp);
    this.host.sound("splat");
  }

  setDifficulty(difficulty: Difficulty): void { this.difficulty = difficulty; }

  /** The player is sitting in the snow pile and cannot act. */
  snowedUnder(): boolean { return this.on && !this.rules.canAct(); }

  /** Ambient walker indexes that are fighting now: the ambient view leaves them out. */
  recruited(): ReadonlySet<number> {
    return new Set(this.opponents.filter((o) => o.walker >= 0).map((o) => o.walker));
  }

  /** The opponents as bodies a snowball can splat on (the player's balls use the activities' own list). */
  bodies(): Body[] {
    return this.opponents.map((o) => ({ x: o.x, y: o.y, z: o.z, radius: OPPONENTS.hitRadius, height: o.mode === "down" ? 0.5 : OPPONENTS.height }));
  }

  fighters(): readonly Opponent[] { return this.opponents; }

  /** The balls the opponents threw, for drawing. */
  enemySnow(): SnowballState { return this.enemy; }

  hud(): FightHud {
    const p = this.rules.player;
    return {
      on: this.on, live: this.live, hp: p.hp, maxHp: 100, snowedUnder: this.snowedUnder(), snowedLeft: Math.max(0, p.down),
      grace: p.grace, flash: this.flash, hitAngle: this.hitAngle, hitIndicator: this.hitIndicator, score: this.rules.score,
      difficulty: this.difficulty, opponents: this.opponents.length, calm: this.calm,
    };
  }

  /** Put away: back to the title, a teleport, a season that has no snow. */
  reset(): void {
    this.setOn(false);
  }

  /** One fixed step. */
  step(dt: number): void {
    if (!this.on) return;
    this.live = this.host.running();
    this.rules.paused = !this.live;
    this.flash = Math.max(0, this.flash - dt / FLASH_SECONDS);
    this.hitIndicator = Math.max(0, this.hitIndicator - dt / HIT_INDICATOR_SECONDS);
    if (!this.live) {
      this.lastPlayerBalls = this.host.playerSnow().balls;
      return;
    }
    if (this.onlineMode) {
      // Only protection runs down here; getting up is the server's `respawn`, never a local timer.
      const p = this.rules.player;
      this.rules.log.tick(dt);
      if (p.status === "up" && p.grace > 0) this.rules.player = { ...p, grace: Math.max(0, p.grace - dt) };
      this.lastPlayerBalls = this.host.playerSnow().balls;
      return;
    }
    const player = this.host.player();
    const feet = player.position;
    const up = this.rules.canAct();

    // The player's own balls: did one land on an opponent?
    this.landPlayerBalls(feet);

    // Recruit and top up (after the calm).
    this.calm = Math.max(0, this.calm - dt);
    this.recruitIn -= dt;
    if (this.calm > 0) this.recruitIn = Math.max(this.recruitIn, 0.5);
    if (this.recruitIn <= 0) {
      this.recruitIn = RECRUIT_EVERY;
      this.topUp(feet);
    }

    // Opponents.
    const env: OpponentEnv = {
      player: { x: feet.x, y: feet.y, z: feet.z, targetable: up && this.rules.player.grace <= 0 },
      difficulty: this.difficulty,
      random: this.rng,
      move: this.move,
      clearLine: this.line,
      heightAt: (x, z) => this.host.collision.terrainHeight(x, z),
    };
    const next: Opponent[] = [];
    let balls = this.enemy.balls as Ball[];
    for (const o of this.opponents) {
      const out = stepOpponent(o, env, dt);
      if (Math.hypot(out.opponent.x - feet.x, out.opponent.z - feet.z) > OPPONENTS.releaseRange) continue;
      next.push(out.opponent);
      const t = out.throwing;
      if (t && balls.length < SNOWBALL.maxInFlight * 2) {
        balls = [...balls, { position: { ...t.from }, velocity: { ...t.velocity }, age: 0, power: t.size }];
        this.rules.thrown(t.by, t.size, t.from.x, t.from.z, t.yaw);
        if (Math.hypot(t.from.x - feet.x, t.from.z - feet.z) < 30) this.host.sound("throw");
      }
    }
    this.opponents = next;

    // Their balls, against the player.
    const body: Body[] = up ? [{ x: feet.x, y: feet.y, z: feet.z, radius: PLAYER.radius, height: PLAYER.height }] : [];
    const before = balls;
    this.enemy = stepSnowballs({ ...this.enemy, balls }, this.host.collision, this.host.bounds, dt, body);
    for (const puff of this.enemy.puffs) {
      if (puff.age > 0 || body.length === 0) continue;
      const reach = PLAYER.radius + SNOWBALL.radius + 0.35;
      const { x, y, z } = puff.position;
      if (Math.hypot(x - feet.x, z - feet.z) > reach || y < feet.y - 0.2 || y > feet.y + PLAYER.height + 0.2) continue;
      const ball = nearestBall(before, puff.position);
      const dir = ball ? ball.velocity : { x: 0, z: -1 };
      this.playerHit(Math.atan2(-dir.x, dir.z), ball?.power ?? OPPONENTS.ballSize, feet);
    }

    // Time, and getting up again.
    const rose = this.rules.step(dt);
    if (rose) this.respawn(player);
    this.lastPlayerBalls = this.host.playerSnow().balls;
  }

  private playerHit(from: number, power: number, feet: { x: number; z: number }): void {
    const by = this.opponents.reduce<{ id: string; diff: number } | null>((best, o) => {
      const bearing = Math.atan2(feet.x - o.x, o.z - feet.z);
      const diff = Math.abs(Math.atan2(Math.sin(bearing - from), Math.cos(bearing - from)));
      return !best || diff < best.diff ? { id: o.id, diff } : best;
    }, null);
    const hit = this.rules.hitPlayer(by?.id ?? "npc", power, from);
    if (hit.result === "hit" || hit.result === "knockout") {
      this.flash = 1;
      this.hitIndicator = 1;
      // The yaw of the attacker's bearing seen from the camera: 0 ahead, positive to the right.
      const relative = from - this.host.cameraYaw();
      this.hitAngle = Math.atan2(Math.sin(relative), Math.cos(relative));
      this.host.sound(hit.result === "knockout" ? "knockout" : "hit");
      if (hit.result === "knockout") this.host.dropHand();
    }
  }

  private landPlayerBalls(feet: { x: number; z: number }): void {
    const snow = this.host.playerSnow();
    const before = this.lastPlayerBalls;
    for (const puff of snow.puffs) {
      if (puff.age > 0) continue;
      for (let i = 0; i < this.opponents.length; i++) {
        const o = this.opponents[i]!;
        const reach = OPPONENTS.hitRadius + SNOWBALL.radius + 0.35;
        const { x, y, z } = puff.position;
        if (Math.hypot(x - o.x, z - o.z) > reach || y < o.y - 0.2 || y > o.y + OPPONENTS.height + 0.2) continue;
        const ball = nearestBall(before, puff.position);
        const power = ball?.power ?? 0.5;
        const hit = hitOpponent(o, damageForSize(power));
        if (hit.result === "protected" || hit.result === "down") break;
        this.opponents[i] = hit.opponent;
        this.rules.landedOnOpponent(o.id, power, Math.atan2(feet.x - o.x, o.z - feet.z), hit.opponent.fighter.hp);
        this.host.sound("splat");
        break;
      }
    }
  }

  /** Recruits nearby ambient students first, then adds new ones on walkable ground out of the player's sight line. */
  private topUp(feet: { x: number; z: number }): void {
    const want = TARGET[this.difficulty];
    const open = want - this.opponents.length;
    if (open <= 0) return;
    const taken = this.recruited();
    const students = this.host.students();
    const picks = chooseRecruits(students, feet, taken, open);
    for (const index of picks) {
      const s = students.find((q) => q.index === index)!;
      this.add(index, s.x, s.z);
    }
    let missing = open - picks.length;
    for (let tries = 0; missing > 0 && tries < 24; tries++) {
      const angle = this.rng() * Math.PI * 2;
      const radius = 24 + this.rng() * 14;
      const x = feet.x + Math.cos(angle) * radius;
      const z = feet.z + Math.sin(angle) * radius;
      if (!this.walkable(x, z)) continue;
      this.add(-1, x, z);
      missing -= 1;
    }
  }

  private add(walker: number, x: number, z: number): void {
    const y = this.host.collision.terrainHeight(x, z);
    this.opponents = [...this.opponents, createOpponent(`npc-${this.nextId++}`, walker, x, y, z, this.rng)];
  }

  private walkable(x: number, z: number): boolean {
    const b = this.host.bounds;
    if (x < b.minX + 2 || x > b.maxX - 2 || z < b.minZ + 2 || z > b.maxZ - 2) return false;
    return teleportPlayer(this.host.player(), x, z, this.host.collision, this.host.bounds) !== this.host.player();
  }

  private respawn(player: PlayerState): void {
    const here = player.position;
    const spot = respawnPoint(
      { x: here.x, z: here.z },
      this.opponents.filter((o) => o.mode !== "down").map((o) => ({ x: o.x, z: o.z })),
      (x, z) => this.walkable(x, z),
    );
    if (spot) {
      const moved = teleportPlayer(player, spot.x, spot.z, this.host.collision, this.host.bounds);
      if (moved !== player) this.host.setPlayer({ ...moved, verticalSpeed: 0 });
    }
    const now = this.host.player().position;
    this.rules.respawned(now.x, now.z);
    this.host.sound("respawn");
  }
}

function nearestBall(balls: readonly Ball[], at: { x: number; y: number; z: number }): Ball | null {
  let best: Ball | null = null;
  let bestD = Infinity;
  for (const ball of balls) {
    const d = Math.hypot(ball.position.x - at.x, ball.position.y - at.y, ball.position.z - at.z);
    if (d < bestD) { best = ball; bestD = d; }
  }
  return best;
}
