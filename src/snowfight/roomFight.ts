/**
 * Online snow fight engine (FEAT-307): the server's own decision about every throw, with no invite and no
 * arena. Everyone who is in a room and has not muted fights is a fighter; a thrown ball can hit any other
 * fighter of the same room that the caller allows (`canHit`: no block between them, neither muted).
 * Pure: no sockets, no clock of its own (callers pass seconds), no DOM. The gateway owns one `RoomFight`
 * and turns its events into messages. Cartoon snow only.
 *
 * `RoomFight` is the only place a fighter's health changes. The origin and speed of a ball come from the
 * server's own copy of the thrower's position and the power, never from the client's claim.
 */
import { aimPitch, aimVelocity, SNOWBALL } from "../activities/snowball.ts";
import { applyHit, createFighter, damageForSize, FIGHT, stepFighter, type Fighter } from "./rules.ts";

export interface Vec { x: number; y: number; z: number }

export interface Member {
  id: number;
  room: string;
  fighter: Fighter;
  /** The last position the server accepted for this member (feet). Null until the first pose, and again after a respawn. */
  pos: Vec | null;
}

interface LiveBall {
  by: number;
  room: string;
  position: Vec;
  velocity: Vec;
  age: number;
  travelled: number;
  power: number;
  /** Ground level at the throw: a ball that falls to it is spent. */
  baseY: number;
}

/** What the server tells the fighters of a room. Ids are connection ids; `eid` counts events. */
export type FightEvent =
  | { type: "hit"; eid: number; room: string; by: number; target: number; dmg: number; hp: number; from: number }
  | { type: "knockout"; eid: number; room: string; by: number; target: number }
  | { type: "respawn"; eid: number; room: string; target: number };

export const BODY = { radius: 0.5, height: 1.75 } as const;

export class RoomFight {
  private readonly members = new Map<number, Member>();
  private balls: LiveBall[] = [];
  private nextEvent = 1;
  private readonly canHit: (by: number, target: number) => boolean;

  /** `canHit(by, target)` is the caller's rule for a pair (blocks, mutes); it is asked only when a ball touches a body. */
  constructor(canHit: (by: number, target: number) => boolean = () => true) {
    this.canHit = canHit;
  }

  has(id: number): boolean { return this.members.has(id); }
  size(): number { return this.members.size; }
  /** Nothing to simulate: no ball in the air and nobody sitting in the snow pile. */
  idle(): boolean {
    return this.balls.length === 0 && [...this.members.values()].every((m) => m.fighter.status === "up");
  }
  member(id: number): Member | undefined { return this.members.get(id); }

  /** A player becomes a fighter: full health and the start protection. Joining twice changes nothing. */
  join(id: number, room: string): void {
    if (this.members.has(id)) return;
    this.members.set(id, { id, room, fighter: { ...createFighter(String(id)), grace: FIGHT.respawnGrace }, pos: null });
  }

  /** A fighter stops (muted, or disconnected). Their balls in flight go with them. */
  leave(id: number): boolean {
    if (!this.members.delete(id)) return false;
    this.balls = this.balls.filter((b) => b.by !== id);
    return true;
  }

  /** The server accepted a new position for this fighter. Anyone who is not a fighter is ignored. */
  setPosition(id: number, pos: Vec): void {
    const member = this.members.get(id);
    if (member) member.pos = pos;
  }

  /** A fighter throws. Refused (false) unless they are up on their feet and under the ball limit. */
  throw(id: number, yaw: number, pitch: number, power: number): boolean {
    const me = this.members.get(id);
    if (!me || !me.pos || me.fighter.status !== "up") return false;
    if (this.balls.filter((b) => b.by === id).length >= SNOWBALL.maxInFlight) return false;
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
    this.balls.push({ by: id, room: me.room, position, velocity, age: 0, travelled: 0, power: p, baseY: me.pos.y });
    return true;
  }

  /**
   * Time passes (seconds): balls fly and may hit another fighter of their room, the fallen get up. Big steps
   * are cut into small ones so a fast ball cannot skip a body.
   */
  step(dt: number): FightEvent[] {
    const out: FightEvent[] = [];
    const sub = Math.max(1, Math.ceil(dt / (1 / 30)));
    for (let i = 0; i < sub; i++) this.stepOnce(dt / sub, out);
    return out;
  }

  private stepOnce(dt: number, out: FightEvent[]): void {
    const eid = (): number => this.nextEvent++;
    const survivors: LiveBall[] = [];
    for (const ball of this.balls) {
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
        if (p.y <= ball.baseY) { ended = true; break; }
        for (const target of this.members.values()) {
          // Never the thrower, never another room, never someone sitting in the snow pile.
          if (target.id === ball.by || target.room !== ball.room || !target.pos || target.fighter.status !== "up") continue;
          const reach = BODY.radius + SNOWBALL.radius;
          if (p.y < target.pos.y - SNOWBALL.radius || p.y > target.pos.y + BODY.height + SNOWBALL.radius) continue;
          if (Math.hypot(p.x - target.pos.x, p.z - target.pos.z) > reach) continue;
          // A blocked or muted pair: the ball flies on through (it is only a picture for them).
          if (!this.canHit(ball.by, target.id)) continue;
          ended = true;
          const result = applyHit(target.fighter, damageForSize(ball.power));
          target.fighter = result.fighter;
          if (result.result === "hit" || result.result === "knockout") {
            const thrower = this.members.get(ball.by)?.pos;
            const from = thrower ? Math.atan2(thrower.x - target.pos.x, -(thrower.z - target.pos.z)) : 0;
            out.push({ type: "hit", eid: eid(), room: ball.room, by: ball.by, target: target.id, dmg: result.dealt, hp: target.fighter.hp, from });
            if (result.result === "knockout") out.push({ type: "knockout", eid: eid(), room: ball.room, by: ball.by, target: target.id });
          }
          break;
        }
      }
      if (ended || age >= SNOWBALL.maxFlight || travelled >= SNOWBALL.maxRange) continue;
      survivors.push({ ...ball, position: next, velocity, age, travelled });
    }
    this.balls = survivors;
    for (const member of this.members.values()) {
      const stepped = stepFighter(member.fighter, dt);
      member.fighter = stepped.fighter;
      // They get up where they fell; the caller clears the position until their next pose.
      if (stepped.rose) out.push({ type: "respawn", eid: eid(), room: member.room, target: member.id });
    }
  }
}
