/**
 * Snow fight rules (FEAT-226): health, protection, knock-out ("snowed under"), respawn point, a local
 * scoreboard and the small plain events that describe a fight. Pure and shareable: no DOM, no three,
 * no clock of its own (the caller passes seconds). The multiplayer lane (FEAT-307) reuses the events.
 * Cartoon snow only: nothing here is blood or violence.
 */

export const FIGHT = {
  maxHp: 100,
  /** Damage of the smallest and the largest ball. */
  damageMin: 10,
  damageMax: 20,
  /** Seconds a hit protects against the next one. */
  hitGrace: 0.4,
  /** Seconds of protection after getting up again. */
  respawnGrace: 3,
  /** Seconds the player sits in the snow pile. */
  snowedSeconds: 3,
  /** Seconds an opponent stays down. */
  opponentDownSeconds: 5,
  /** A respawn point is at least this far from every thrower when one exists. */
  safeDistance: 18,
} as const;

export type FighterStatus = "up" | "snowed";

export interface Fighter {
  id: string;
  hp: number;
  status: FighterStatus;
  /** Seconds of protection left: a hit does nothing while it is above zero. */
  grace: number;
  /** Seconds left in the snow pile while snowed under. */
  down: number;
}

export function createFighter(id: string, hp: number = FIGHT.maxHp): Fighter {
  return { id, hp, status: "up", grace: 0, down: 0 };
}

/** Damage for a ball of `size` in 0..1 (a fresh small ball to a fully packed one), 10 to 20, whole numbers. */
export function damageForSize(size: number): number {
  const s = Number.isFinite(size) ? Math.max(0, Math.min(1, size)) : 0;
  return Math.round(FIGHT.damageMin + (FIGHT.damageMax - FIGHT.damageMin) * s);
}

export type HitResult = "hit" | "knockout" | "protected" | "down";

/** A ball lands on a fighter. Protected or already down: nothing changes. */
export function applyHit(
  fighter: Fighter,
  damage: number,
  downSeconds: number = FIGHT.snowedSeconds,
): { fighter: Fighter; result: HitResult; dealt: number } {
  if (fighter.status === "snowed") return { fighter, result: "down", dealt: 0 };
  if (fighter.grace > 0) return { fighter, result: "protected", dealt: 0 };
  const dealt = Math.min(fighter.hp, Math.max(0, Math.round(damage)));
  const hp = fighter.hp - dealt;
  if (hp <= 0) return { fighter: { ...fighter, hp: 0, status: "snowed", down: downSeconds, grace: 0 }, result: "knockout", dealt };
  return { fighter: { ...fighter, hp, grace: FIGHT.hitGrace }, result: "hit", dealt };
}

/** Time passes. `rose` is true on the step the fighter gets up (full health, protected). */
export function stepFighter(fighter: Fighter, dt: number): { fighter: Fighter; rose: boolean } {
  if (fighter.status === "snowed") {
    const down = fighter.down - dt;
    if (down > 0) return { fighter: { ...fighter, down }, rose: false };
    return { fighter: { ...fighter, hp: FIGHT.maxHp, status: "up", down: 0, grace: FIGHT.respawnGrace }, rose: true };
  }
  return fighter.grace > 0
    ? { fighter: { ...fighter, grace: Math.max(0, fighter.grace - dt) }, rose: false }
    : { fighter, rose: false };
}

export interface Point { x: number; z: number }

/**
 * The nearest safe walkable point to `from`, at least `FIGHT.safeDistance` from every thrower. Ring samples
 * around `from`, nearest first; with none far enough, the one farthest from the throwers. Null with no walkable sample.
 */
export function respawnPoint(from: Point, throwers: readonly Point[], walkable: (x: number, z: number) => boolean): Point | null {
  let best: { p: Point; far: number } | null = null;
  const away = (p: Point): number => throwers.reduce((m, t) => Math.min(m, Math.hypot(t.x - p.x, t.z - p.z)), Infinity);
  for (let radius = 0; radius <= 60; radius += radius < 4 ? 2 : 4) {
    const count = radius === 0 ? 1 : Math.max(8, Math.round(radius * 1.5));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const p = { x: from.x + Math.cos(angle) * radius, z: from.z + Math.sin(angle) * radius };
      if (!walkable(p.x, p.z)) continue;
      const far = away(p);
      if (far >= FIGHT.safeDistance) return p;
      if (!best || far > best.far) best = { p, far };
    }
  }
  return best ? best.p : null;
}

// ---- events -------------------------------------------------------------------------------------------

interface EventBase { id: number; /** Seconds since the fight started. */ t: number }
export interface ThrowEvent extends EventBase { type: "throw"; by: string; size: number; x: number; z: number; yaw: number }
export interface HitEvent extends EventBase {
  type: "hit"; by: string; target: string; damage: number; hp: number;
  /** World yaw of the direction the ball came from. */
  from: number;
}
export interface KnockoutEvent extends EventBase { type: "knockout"; by: string; target: string }
export interface RespawnEvent extends EventBase { type: "respawn"; target: string; x: number; z: number }
export type FightEvent = ThrowEvent | HitEvent | KnockoutEvent | RespawnEvent;

type EventBody<E extends FightEvent["type"]> = Omit<Extract<FightEvent, { type: E }>, "id" | "t" | "type">;

/** Hands out ids and the clock; the events are plain objects, safe to send as JSON. */
export class EventLog {
  private next = 1;
  private clock = 0;
  readonly events: FightEvent[] = [];
  private readonly limit: number;
  constructor(limit = 64) { this.limit = limit; }
  tick(dt: number): void { this.clock += dt; }
  push<E extends FightEvent["type"]>(type: E, body: EventBody<E>): Extract<FightEvent, { type: E }> {
    const event = { ...body, type, id: this.next++, t: this.clock } as unknown as Extract<FightEvent, { type: E }>;
    this.events.push(event);
    if (this.events.length > this.limit) this.events.splice(0, this.events.length - this.limit);
    return event;
  }
}

// ---- scoreboard ---------------------------------------------------------------------------------------

export const SCORE_KEY = "mcgill.snowfight.v1";

export interface Scoreboard {
  v: 1;
  /** Hits landed on opponents. */
  hits: number;
  /** Times the player was snowed under. */
  snowedUnder: number;
  /** Most hits landed in a row without being hit. */
  bestStreak: number;
}

export function emptyScore(): Scoreboard { return { v: 1, hits: 0, snowedUnder: 0, bestStreak: 0 }; }

export type ScoreStorage = Pick<Storage, "getItem" | "setItem">;

const whole = (n: unknown): number => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.min(Math.floor(n), 1_000_000) : 0);

/** Reads the saved score; anything missing, corrupt or from another version gives an empty one. */
export function loadScore(storage: ScoreStorage | null | undefined): Scoreboard {
  try {
    const raw = storage?.getItem(SCORE_KEY);
    if (!raw) return emptyScore();
    const data = JSON.parse(raw) as Record<string, unknown> | null;
    if (!data || typeof data !== "object" || data.v !== 1) return emptyScore();
    return { v: 1, hits: whole(data.hits), snowedUnder: whole(data.snowedUnder), bestStreak: whole(data.bestStreak) };
  } catch {
    return emptyScore();
  }
}

/** False when nothing could be saved (no storage, private mode, full). */
export function saveScore(storage: ScoreStorage | null | undefined, score: Scoreboard): boolean {
  try {
    if (!storage) return false;
    storage.setItem(SCORE_KEY, JSON.stringify(score));
    return true;
  } catch {
    return false;
  }
}

// ---- the player's side of a fight ---------------------------------------------------------------------

export const PLAYER_ID = "me";

/** What `FightRules.hitPlayer` reports for the HUD. */
export interface PlayerHit { result: HitResult; damage: number; from: number; events: FightEvent[] }

/**
 * The local player's health, score and events. The caller feeds it balls that landed and time passing;
 * `paused` (flight, photo mode, panels) stops damage and the protection clock alike.
 */
export class FightRules {
  player: Fighter = createFighter(PLAYER_ID);
  score: Scoreboard;
  streak = 0;
  paused = false;
  readonly log = new EventLog();
  private readonly storage: ScoreStorage | null;

  constructor(storage: ScoreStorage | null = null) {
    this.storage = storage;
    this.score = loadScore(storage);
  }

  /** Records a throw (by anyone) for the log. */
  thrown(by: string, size: number, x: number, z: number, yaw: number): ThrowEvent {
    return this.log.push("throw", { by, size, x, z, yaw });
  }

  /** The player's ball landed on an opponent. */
  landedOnOpponent(target: string, size: number, from: number, hp: number): void {
    this.streak += 1;
    this.score = { ...this.score, hits: this.score.hits + 1, bestStreak: Math.max(this.score.bestStreak, this.streak) };
    this.log.push("hit", { by: PLAYER_ID, target, damage: damageForSize(size), hp, from });
    this.save();
  }

  /** An opponent's ball reached the player. `from` is the world yaw the ball came from. */
  hitPlayer(by: string, size: number, from: number): PlayerHit {
    if (this.paused) return { result: "protected", damage: 0, from, events: [] };
    const out = applyHit(this.player, damageForSize(size));
    this.player = out.fighter;
    const events: FightEvent[] = [];
    if (out.result === "hit" || out.result === "knockout") {
      this.streak = 0;
      events.push(this.log.push("hit", { by, target: PLAYER_ID, damage: out.dealt, hp: this.player.hp, from }));
    }
    if (out.result === "knockout") {
      this.score = { ...this.score, snowedUnder: this.score.snowedUnder + 1 };
      events.push(this.log.push("knockout", { by, target: PLAYER_ID }));
      this.save();
    }
    return { result: out.result, damage: out.dealt, from, events };
  }

  /**
   * Online match (FEAT-307): the server decided this hit, so health is what it says. The same protection and
   * score rules apply as for a local hit; nothing is decided here.
   */
  serverHit(by: string, damage: number, hp: number, from: number): PlayerHit {
    this.player = { ...this.player, hp: Math.max(0, Math.min(FIGHT.maxHp, Math.round(hp))), grace: FIGHT.hitGrace };
    this.streak = 0;
    const event = this.log.push("hit", { by, target: PLAYER_ID, damage, hp: this.player.hp, from });
    return { result: "hit", damage, from, events: [event] };
  }

  /** Online match: the server says the player is snowed under. */
  serverKnockout(by: string): FightEvent {
    this.player = { ...this.player, hp: 0, status: "snowed", down: FIGHT.snowedSeconds, grace: 0 };
    this.score = { ...this.score, snowedUnder: this.score.snowedUnder + 1 };
    this.save();
    return this.log.push("knockout", { by, target: PLAYER_ID });
  }

  /** Online match: the server says the player is up again, at full health and protected. */
  serverRespawn(x: number, z: number): RespawnEvent {
    this.player = { ...createFighter(PLAYER_ID), grace: FIGHT.respawnGrace };
    return this.log.push("respawn", { target: PLAYER_ID, x, z });
  }

  /** Online match: the server says the player's ball hit someone. */
  landedOnPeer(target: string, damage: number, from: number, hp: number): void {
    this.streak += 1;
    this.score = { ...this.score, hits: this.score.hits + 1, bestStreak: Math.max(this.score.bestStreak, this.streak) };
    this.log.push("hit", { by: PLAYER_ID, target, damage, hp, from });
    this.save();
  }

  /** Time passes; true on the step the player gets up (the caller then moves them to `respawnPoint`). */
  step(dt: number): boolean {
    if (this.paused) return false;
    this.log.tick(dt);
    const out = stepFighter(this.player, dt);
    this.player = out.fighter;
    return out.rose;
  }

  respawned(x: number, z: number): RespawnEvent {
    return this.log.push("respawn", { target: PLAYER_ID, x, z });
  }

  /** The player can act (throw, move): not snowed under. */
  canAct(): boolean { return this.player.status === "up"; }

  /** Fresh health, no knock-out; the score stays. */
  reset(): void {
    this.player = createFighter(PLAYER_ID);
    this.streak = 0;
  }

  private save(): void { saveScore(this.storage, this.score); }
}
