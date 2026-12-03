/**
 * Online snow fight engine (FEAT-307.1, .3, .4, .5): invites, matches, teams and the server's own decision
 * about every throw. Pure: no sockets, no clock of its own (callers pass milliseconds or seconds), no DOM.
 * The gateway owns one `InviteBook` and one `MatchBook` and turns their results into messages.
 *
 * The one rule everything follows: damage exists only inside a match. `MatchBook` is the only place a
 * fighter's health changes, a ball is only tested against members of the thrower's own match and only
 * against the other team, so a free-roam player cannot be hit and cannot hit. Cartoon snow only.
 */
import { aimPitch, aimVelocity, SNOWBALL } from "../activities/snowball.ts";
import {
  applyHit, createFighter, damageForSize, FIGHT, respawnPoint, stepFighter, type Fighter,
} from "./rules.ts";
import {
  ARENAS, assignTeam, insideArena, MATCH_CAP, pickArena, pickOpenMatch, type Arena, type MatchCap, type Pad, type Team, type TeamCount,
} from "./arenas.ts";

// ---- invites ------------------------------------------------------------------------------------------

export const INVITE = {
  /** A fight can be offered only to someone this close, in metres. */
  rangeM: 25,
  /** Seconds-in-ms the other person has to answer before both are free again. */
  timeoutMs: 20_000,
} as const;

export interface Invite { from: number; to: number; expiresAt: number }

export type InviteRefusal = "self" | "not-nearby" | "busy";
export type AnswerRefusal = "no-invite" | "expired";

/** Pending invitations: one outstanding per sender and one per receiver. Declining or timing out changes nothing else. */
export class InviteBook {
  private readonly byTarget = new Map<number, Invite>();

  ask(from: number, to: number, distance: number, now: number): { ok: true; invite: Invite } | { ok: false; code: InviteRefusal } {
    if (from === to) return { ok: false, code: "self" };
    if (!(distance <= INVITE.rangeM)) return { ok: false, code: "not-nearby" };
    this.expire(now);
    if (this.byTarget.has(to) || [...this.byTarget.values()].some((i) => i.from === from)) return { ok: false, code: "busy" };
    const invite = { from, to, expiresAt: now + INVITE.timeoutMs };
    this.byTarget.set(to, invite);
    return { ok: true, invite };
  }

  /** The receiver answers the invite from `from`. The invite is spent either way. */
  answer(to: number, from: number, now: number): { ok: true; invite: Invite } | { ok: false; code: AnswerRefusal } {
    const invite = this.byTarget.get(to);
    if (!invite || invite.from !== from) return { ok: false, code: "no-invite" };
    this.byTarget.delete(to);
    if (now > invite.expiresAt) return { ok: false, code: "expired" };
    return { ok: true, invite };
  }

  /** Removes and returns the invites that have run out. */
  expire(now: number): Invite[] {
    const gone: Invite[] = [];
    for (const [to, invite] of this.byTarget) {
      if (now > invite.expiresAt) {
        this.byTarget.delete(to);
        gone.push(invite);
      }
    }
    return gone;
  }

  /** Removes and returns every invite this peer sent or was sent (they left, or went into a match). */
  drop(id: number): Invite[] {
    const gone: Invite[] = [];
    for (const [to, invite] of this.byTarget) {
      if (invite.from === id || invite.to === id) {
        this.byTarget.delete(to);
        gone.push(invite);
      }
    }
    return gone;
  }

  /** Removes and returns the invites between two peers, in either direction (they blocked each other). */
  dropBetween(a: number, b: number): Invite[] {
    const gone: Invite[] = [];
    for (const [to, invite] of this.byTarget) {
      if ((invite.from === a && invite.to === b) || (invite.from === b && invite.to === a)) {
        this.byTarget.delete(to);
        gone.push(invite);
      }
    }
    return gone;
  }

  pending(): number { return this.byTarget.size; }
}

// ---- matches ------------------------------------------------------------------------------------------

export interface Vec { x: number; y: number; z: number }

export interface Member {
  id: number;
  team: Team;
  fighter: Fighter;
  /** The last position the server accepted for this member (feet). Null until the first pose. */
  pos: Vec | null;
}

interface LiveBall {
  by: number;
  team: Team;
  position: Vec;
  velocity: Vec;
  age: number;
  travelled: number;
  power: number;
  /** Ground level at the throw: mounds stand on it. */
  baseY: number;
}

export interface Match {
  arena: Arena;
  members: Map<number, Member>;
  lastJoined: Team | null;
  balls: LiveBall[];
  nextEvent: number;
}

/** What the server tells the match's members. Ids are connection ids; `eid` counts events inside one match. */
export type MatchEvent =
  | { type: "hit"; eid: number; by: number; target: number; dmg: number; hp: number; from: number }
  | { type: "knockout"; eid: number; by: number; target: number }
  | { type: "respawn"; eid: number; target: number; x: number; z: number };

export interface Placement { id: number; team: Team; pad: Pad }

export type JoinRefusal = "in-match" | "no-match" | "match-full" | "no-open-match" | "unavailable";

export const BODY = { radius: 0.5, height: 1.75 } as const;
/** Throwing from this far outside the soft boundary is refused (the boundary is soft, not a wall). */
const BOUNDARY_SLACK = 4;

export class MatchBook {
  private readonly matches = new Map<string, Match>();
  private readonly arenas: readonly Arena[];
  private readonly cap: MatchCap;

  /** `cap` is the soft cap per match; the default is the real one (8 in all, 4 a side). */
  constructor(arenas: readonly Arena[] = ARENAS, cap: MatchCap = MATCH_CAP) {
    this.arenas = arenas;
    this.cap = cap;
  }

  matchOf(id: number): Match | undefined {
    for (const match of this.matches.values()) if (match.members.has(id)) return match;
    return undefined;
  }

  member(id: number): Member | undefined {
    return this.matchOf(id)?.members.get(id);
  }

  get(arenaId: string): Match | undefined { return this.matches.get(arenaId); }
  all(): Match[] { return [...this.matches.values()]; }
  live(): number { return this.matches.size; }

  count(match: Match): TeamCount {
    const c = { A: 0, B: 0 };
    for (const m of match.members.values()) c[m.team] += 1;
    return c;
  }

  /** Matches that can take a joiner, with their arena id. */
  openIds(): string[] {
    return this.all().filter((m) => m.members.size > 0 && this.hasRoom(m)).map((m) => m.arena.id);
  }

  private hasRoom(match: Match): boolean {
    return assignTeam(this.count(match), match.lastJoined, this.cap) !== null;
  }

  /** The accepted challenge: the challenger on team A, the accepter on team B, in an empty arena. */
  open(challenger: number, accepter: number): { ok: true; match: Match; placed: Placement[] } | { ok: false; code: "arenas-full" | "in-match" } {
    if (this.matchOf(challenger) || this.matchOf(accepter)) return { ok: false, code: "in-match" };
    const load = new Map<string, number>(this.arenas.map((a) => [a.id, this.matches.get(a.id)?.members.size ?? 0]));
    const arena = pickArena(load, this.arenas);
    if (!arena) return { ok: false, code: "arenas-full" };
    const match: Match = { arena, members: new Map(), lastJoined: "B", balls: [], nextEvent: 1 };
    this.matches.set(arena.id, match);
    return {
      ok: true,
      match,
      placed: [this.place(match, challenger, "A"), this.place(match, accepter, "B")],
    };
  }

  private place(match: Match, id: number, team: Team): Placement {
    const fighter = { ...createFighter(String(id)), grace: FIGHT.respawnGrace };
    match.members.set(id, { id, team, fighter, pos: null });
    return { id, team, pad: match.arena.pads[team] };
  }

  /**
   * Someone asks to join an open match: the one they name, or the open one with the fewest fighters. The
   * server puts them on the smaller team (alternating when even) and on that team's pad. `allowed` lets the
   * caller keep a joiner out of a match (a block between them and a member): such a match does not count.
   */
  join(
    id: number, arenaId?: string, allowed: (match: Match) => boolean = () => true,
  ): { ok: true; match: Match; placed: Placement } | { ok: false; code: JoinRefusal; open: string[] } {
    const open = this.all().filter((m) => m.members.size > 0 && this.hasRoom(m) && allowed(m)).map((m) => m.arena.id);
    if (this.matchOf(id)) return { ok: false, code: "in-match", open };
    let target: string | null = arenaId ?? null;
    if (target === null) {
      target = pickOpenMatch(new Map(this.all().filter(allowed).map((m) => [m.arena.id, this.count(m)])), this.cap);
      if (target === null) return { ok: false, code: "no-open-match", open };
    }
    const match = this.matches.get(target);
    if (!match || match.members.size === 0) return { ok: false, code: "no-match", open };
    if (!allowed(match)) return { ok: false, code: "unavailable", open };
    const team = assignTeam(this.count(match), match.lastJoined, this.cap);
    if (!team) return { ok: false, code: "match-full", open };
    match.lastJoined = team;
    return { ok: true, match, placed: this.place(match, id, team) };
  }

  /** A member leaves (or disconnects). The match ends with its last member. */
  leave(id: number): { match: Match; ended: boolean } | null {
    const match = this.matchOf(id);
    if (!match) return null;
    match.members.delete(id);
    match.balls = match.balls.filter((b) => b.by !== id);
    const ended = match.members.size === 0;
    if (ended) this.matches.delete(match.arena.id);
    return { match, ended };
  }

  /** The server accepted a new position for this member. Anyone outside a match is ignored. */
  setPosition(id: number, pos: Vec): void {
    const member = this.member(id);
    if (member) member.pos = pos;
  }

  /**
   * A member throws. Refused (false) unless they are in a match, up on their feet, inside the soft boundary,
   * and under the ball limit. The origin and the speed come from the server's own copy of the member's
   * position and the power, never from the client's claim of where the ball is.
   */
  throw(id: number, yaw: number, pitch: number, power: number): boolean {
    const match = this.matchOf(id);
    const me = match?.members.get(id);
    if (!match || !me || !me.pos || me.fighter.status !== "up") return false;
    if (Math.hypot(me.pos.x - match.arena.x, me.pos.z - match.arena.z) > match.arena.radius + BOUNDARY_SLACK) return false;
    if (match.balls.filter((b) => b.by === id).length >= SNOWBALL.maxInFlight) return false;
    const p = Math.max(0, Math.min(1, power));
    const forward = { x: Math.sin(yaw), z: -Math.cos(yaw) };
    const chest = { x: me.pos.x, y: me.pos.y + SNOWBALL.handHeight, z: me.pos.z };
    const position = {
      x: chest.x - forward.z * 0.3 + forward.x * 0.3,
      y: chest.y,
      z: chest.z + forward.x * 0.3 + forward.z * 0.3,
    };
    const speed = SNOWBALL.speed * (SNOWBALL.minSpeedFraction + (1 - SNOWBALL.minSpeedFraction) * p);
    const velocity = aimVelocity(position, chest, yaw, aimPitch(pitch), speed);
    match.balls.push({ by: id, team: me.team, position, velocity, age: 0, travelled: 0, power: p, baseY: me.pos.y });
    return true;
  }

  /**
   * Time passes (seconds): balls fly and may hit the other team, the fallen get up. Returns the events, each
   * with the match they belong to. Big steps are cut into small ones so a fast ball cannot skip a body.
   */
  step(dt: number): Array<{ match: Match; event: MatchEvent }> {
    const out: Array<{ match: Match; event: MatchEvent }> = [];
    for (const match of this.matches.values()) {
      const sub = Math.max(1, Math.ceil(dt / (1 / 30)));
      for (let i = 0; i < sub; i++) this.stepMatch(match, dt / sub, out);
    }
    return out;
  }

  private stepMatch(match: Match, dt: number, out: Array<{ match: Match; event: MatchEvent }>): void {
    const push = (event: MatchEvent): void => { out.push({ match, event }); };
    const eid = (): number => match.nextEvent++;
    const survivors: LiveBall[] = [];
    for (const ball of match.balls) {
      const velocity = { ...ball.velocity, y: ball.velocity.y - SNOWBALL.gravity * dt };
      const next = {
        x: ball.position.x + velocity.x * dt,
        y: ball.position.y + velocity.y * dt,
        z: ball.position.z + velocity.z * dt,
      };
      const length = Math.hypot(next.x - ball.position.x, next.y - ball.position.y, next.z - ball.position.z);
      const age = ball.age + dt;
      const travelled = ball.travelled + length;
      let ended = false;
      const samples = Math.max(1, Math.ceil(length / 0.25));
      for (let s = 1; s <= samples && !ended; s++) {
        const t = s / samples;
        const p = {
          x: ball.position.x + (next.x - ball.position.x) * t,
          y: ball.position.y + (next.y - ball.position.y) * t,
          z: ball.position.z + (next.z - ball.position.z) * t,
        };
        // A mound stops the ball: this is what cover is for.
        if (match.arena.mounds.some((m) => Math.hypot(p.x - m.x, p.z - m.z) <= m.r && p.y <= ball.baseY + m.h)) { ended = true; break; }
        if (p.y <= ball.baseY) { ended = true; break; }
        for (const target of match.members.values()) {
          // No friendly fire: only the other side. Someone sitting in the snow pile is not a target.
          if (target.team === ball.team || !target.pos || target.fighter.status !== "up") continue;
          const reach = BODY.radius + SNOWBALL.radius;
          if (p.y < target.pos.y - SNOWBALL.radius || p.y > target.pos.y + BODY.height + SNOWBALL.radius) continue;
          if (Math.hypot(p.x - target.pos.x, p.z - target.pos.z) > reach) continue;
          ended = true;
          const result = applyHit(target.fighter, damageForSize(ball.power));
          target.fighter = result.fighter;
          if (result.result === "hit" || result.result === "knockout") {
            const thrower = match.members.get(ball.by)?.pos;
            const from = thrower ? Math.atan2(thrower.x - target.pos.x, -(thrower.z - target.pos.z)) : 0;
            push({ type: "hit", eid: eid(), by: ball.by, target: target.id, dmg: result.dealt, hp: target.fighter.hp, from });
            if (result.result === "knockout") push({ type: "knockout", eid: eid(), by: ball.by, target: target.id });
          }
          break;
        }
      }
      if (ended || age >= SNOWBALL.maxFlight || travelled >= SNOWBALL.maxRange) continue;
      survivors.push({ ...ball, position: next, velocity, age, travelled });
    }
    match.balls = survivors;
    for (const member of match.members.values()) {
      const out2 = stepFighter(member.fighter, dt);
      member.fighter = out2.fighter;
      if (!out2.rose) continue;
      const enemies = [...match.members.values()].filter((m) => m.team !== member.team && m.pos && m.fighter.status === "up").map((m) => m.pos!);
      const pad = match.arena.pads[member.team];
      const spot = respawnPoint(pad, enemies, (x, z) =>
        insideArena(match.arena, x, z) && !match.arena.mounds.some((m) => Math.hypot(x - m.x, z - m.z) <= m.r + 0.5)) ?? pad;
      push({ type: "respawn", eid: eid(), target: member.id, x: spot.x, z: spot.z });
    }
  }

  /** Teams present in a match, for a message. */
  roster(match: Match): Array<{ id: number; team: Team }> {
    return [...match.members.values()].map((m) => ({ id: m.id, team: m.team }));
  }
}
