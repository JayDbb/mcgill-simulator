/**
 * The referee: turns what the ball does into faults and points. Court frame (see court.ts).
 * Player 0 (the human) plays from +z, player 1 from -z. Singles lines count.
 */
import type { BallEvent } from "./ball.ts";
import { COURT } from "./court.ts";
import type { Side } from "./scoring.ts";

export type PointReason = "out" | "net" | "double-fault" | "short" | "winner" | "unreturned" | "own-side";

export interface Rally {
  server: Side;
  /** The last player to hit the ball, or null while it is still in the server's hand. */
  hitter: Side | null;
  /** True from the serve until the receiver's first return. */
  isServe: boolean;
  /** 1 or 2. */
  serveNumber: 1 | 2;
  /** Whether the ball has landed validly on the hitter's opponent's side. */
  landed: boolean;
}

export type Verdict =
  | { type: "none" }
  | { type: "fault"; reason: "out" | "net" | "wrong-box" | "missed" }
  | { type: "point"; winner: Side; reason: PointReason }
  | { type: "in" };

/** The z sign of a player's end. */
export const endOf = (side: Side): 1 | -1 => (side === 0 ? 1 : -1);
const other = (side: Side): Side => (side === 0 ? 1 : 0);

export function newRally(server: Side, serveNumber: 1 | 2 = 1): Rally {
  return { server, hitter: null, isServe: true, serveNumber, landed: false };
}

/**
 * The diagonal service box for the next serve: which end it is on (opposite the server) and the
 * sign of x. The server's right is +x when serving from +z.
 */
export function serviceBox(server: Side, deuce: boolean): { zSign: 1 | -1; xSign: 1 | -1 } {
  const rightOfServer = endOf(server); // facing -z from +z, right is +x; reversed at the other end
  const serverX = deuce ? rightOfServer : -rightOfServer;
  return { zSign: endOf(other(server)), xSign: serverX === 1 ? -1 : 1 };
}

/** A hit: the ball leaves `by`'s racket. */
export function recordHit(rally: Rally, by: Side): Rally {
  return { ...rally, hitter: by, landed: false, isServe: rally.hitter === null ? true : rally.isServe && by === rally.server };
}

const LINE = COURT.lineWidth / 2;

/** Whether (x, z) is a good landing for the current shot. */
export function isIn(rally: Rally, x: number, z: number, deuce: boolean): boolean {
  const hitter = rally.hitter!;
  if (Math.sign(z) !== endOf(other(hitter))) return false;
  if (Math.abs(x) > COURT.singlesHalfWidth + LINE) return false;
  if (rally.isServe && hitter === rally.server) {
    const box = serviceBox(rally.server, deuce);
    return Math.abs(z) <= COURT.serviceLine + LINE && Math.sign(x) === box.xSign;
  }
  return Math.abs(z) <= COURT.halfLength + LINE;
}

/**
 * Judges one ball event. `bounces` is the ball's bounce count after the event. Returns the new
 * rally and what the referee says.
 */
export function judgeBounce(rally: Rally, event: Extract<BallEvent, { type: "bounce" }>, bounces: number, deuce: boolean): { rally: Rally; verdict: Verdict } {
  const hitter = rally.hitter;
  if (hitter === null) {
    // A dropped toss: the ball fell without being struck.
    return { rally, verdict: { type: "fault", reason: "missed" } };
  }
  if (bounces === 1) {
    if (isIn(rally, event.x, event.z, deuce)) return { rally: { ...rally, landed: true }, verdict: { type: "in" } };
    const own = Math.sign(event.z) === endOf(hitter);
    if (rally.isServe && hitter === rally.server) {
      return { rally, verdict: { type: "fault", reason: own ? "net" : Math.abs(event.x) <= COURT.singlesHalfWidth && Math.abs(event.z) <= COURT.halfLength ? "wrong-box" : "out" } };
    }
    return { rally, verdict: { type: "point", winner: other(hitter), reason: own ? "net" : "out" } };
  }
  // A second bounce on the far side before a return: the hitter wins the point.
  if (rally.landed) return { rally, verdict: { type: "point", winner: hitter, reason: rally.isServe ? "unreturned" : "winner" } };
  return { rally, verdict: { type: "point", winner: other(hitter), reason: "out" } };
}

/** A dead ball that was never ruled on, such as one that stuck in the net. */
export function judgeDead(rally: Rally): Verdict {
  const hitter = rally.hitter;
  if (hitter === null) return { type: "fault", reason: "missed" };
  if (rally.landed) return { type: "point", winner: hitter, reason: "winner" };
  if (rally.isServe && hitter === rally.server) return { type: "fault", reason: "net" };
  return { type: "point", winner: other(hitter), reason: "net" };
}

/** After a fault: the second serve, or a double fault that gives the point to the receiver. */
export function afterFault(rally: Rally): { rally: Rally; verdict: Verdict } {
  if (rally.serveNumber === 1) return { rally: newRally(rally.server, 2), verdict: { type: "none" } };
  return { rally, verdict: { type: "point", winner: other(rally.server), reason: "double-fault" } };
}
