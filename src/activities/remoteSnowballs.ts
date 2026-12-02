/**
 * Snowballs thrown by other players (FEAT-307, docs/multiplayer-snowfight-events.md): harmless and
 * visual only. The local ball code flies them and puffs them on walls; no body is passed, so nothing
 * is ever hit. Pure: no DOM or Three.js.
 */
import type { Bounds } from "../core/coords.ts";
import type { ServerControl } from "../net/protocol.ts";
import type { Vec3, WorldCollision } from "../world/types.ts";
import { createSnowballs, stepSnowballs, throwSnowball, type SnowballState } from "./snowball.ts";

export type ThrowMessage = Extract<ServerControl, { t: "throw" }>;

export interface ThrowGate {
  /** The player chose to hide other players. */
  hidePlayers: boolean;
  /** The server advertised the throw relay (its snow fight flag is on). */
  serverThrow: boolean;
  /** The sender is muted on this client. */
  senderMuted: boolean;
  /** The sender is a peer this client knows (blocked senders are never sent by the server). */
  senderKnown: boolean;
}

/** Whether a relayed throw is drawn: not with the server flag off, hidden players, a muted or unknown sender. */
export function shouldDrawThrow(gate: ThrowGate): boolean {
  return gate.serverThrow && !gate.hidePlayers && gate.senderKnown && !gate.senderMuted;
}

export class RemoteSnowballs {
  private state: SnowballState = createSnowballs();

  /** Balls in flight and puffs, for the activity view. */
  get balls(): SnowballState["balls"] { return this.state.balls; }
  get puffs(): SnowballState["puffs"] { return this.state.puffs; }

  /** A ball leaves a peer's hand: the origin is the peer's feet, as the local throw takes it. */
  spawn(message: ThrowMessage, collision: WorldCollision): void {
    if (![message.x, message.y, message.z, message.yaw, message.pitch, message.p].every(Number.isFinite)) return;
    const feet: Vec3 = { x: message.x, y: message.y, z: message.z };
    const power = Math.max(0, Math.min(1, message.p));
    const pitch = Math.max(-1.5, Math.min(1.5, message.pitch));
    this.state = throwSnowball({ ...this.state, hand: "ready" }, feet, message.yaw, pitch, collision, power);
  }

  step(collision: WorldCollision, bounds: Bounds, dt: number): void {
    if (this.state.balls.length === 0 && this.state.puffs.length === 0) return;
    this.state = stepSnowballs(this.state, collision, bounds, dt);
  }

  clear(): void {
    this.state = createSnowballs();
  }
}
