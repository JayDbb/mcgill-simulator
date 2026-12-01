/**
 * FEAT-305: server-owned Regular tag state (in-memory, per room).
 */
export const TAG_INVITE_RANGE_M = 25;
export const TAG_INVITE_TIMEOUT_MS = 20_000;
export const TAG_MAX_PLAYERS = 8;
export const TAG_ROUND_MS = 3 * 60_000;
export const TAG_COUNTDOWN_MS = 5_000;
export const TAG_IMMUNITY_MS = 3_000;
export const TAG_TOUCH_RANGE_M = 1.6;

export type TagPhase = "idle" | "invite" | "countdown" | "playing" | "results";

export interface TagPlayer {
  id: number;
  publicId: string;
  name: string;
  x: number;
  z: number;
  itMs: number;
  immuneUntil: number;
}

export interface TagInvite {
  from: number;
  to: number;
  expiresAt: number;
}

export interface TagGame {
  room: string;
  phase: TagPhase;
  players: Map<number, TagPlayer>;
  invite: TagInvite | null;
  itId: number | null;
  phaseEndsAt: number;
  startedAt: number;
}

export interface TagResultRow {
  id: number;
  name: string;
  itMs: number;
}

export class TagArena {
  private readonly games = new Map<string, TagGame>();

  get(room: string): TagGame | null {
    return this.games.get(room) ?? null;
  }

  ask(
    room: string,
    from: TagPlayer,
    toId: number,
    toPos: { x: number; z: number },
    now: number,
  ): { ok: true } | { ok: false; error: string } {
    let game = this.games.get(room);
    if (game && game.phase !== "idle" && game.phase !== "invite") {
      return { ok: false, error: "busy" };
    }
    if (Math.hypot(from.x - toPos.x, from.z - toPos.z) > TAG_INVITE_RANGE_M) {
      return { ok: false, error: "out-of-range" };
    }
    if (!game) {
      game = {
        room,
        phase: "invite",
        players: new Map([[from.id, { ...from, itMs: 0, immuneUntil: 0 }]]),
        invite: null,
        itId: null,
        phaseEndsAt: now + TAG_INVITE_TIMEOUT_MS,
        startedAt: 0,
      };
      this.games.set(room, game);
    }
    if (game.players.size >= TAG_MAX_PLAYERS) return { ok: false, error: "full" };
    game.invite = { from: from.id, to: toId, expiresAt: now + TAG_INVITE_TIMEOUT_MS };
    game.phase = "invite";
    game.phaseEndsAt = game.invite.expiresAt;
    game.players.set(from.id, { ...from, itMs: game.players.get(from.id)?.itMs ?? 0, immuneUntil: 0 });
    return { ok: true };
  }

  answer(
    room: string,
    fromId: number,
    accept: boolean,
    joiner: TagPlayer | null,
    now: number,
  ): { ok: true; game: TagGame } | { ok: false; error: string } {
    const game = this.games.get(room);
    if (!game || game.phase !== "invite" || !game.invite) return { ok: false, error: "no-invite" };
    if (game.invite.to !== fromId) return { ok: false, error: "not-target" };
    if (now > game.invite.expiresAt) {
      game.phase = "idle";
      game.invite = null;
      return { ok: false, error: "expired" };
    }
    if (!accept) {
      game.invite = null;
      game.phase = "idle";
      return { ok: true, game };
    }
    if (!joiner) return { ok: false, error: "missing-player" };
    game.players.set(joiner.id, { ...joiner, itMs: 0, immuneUntil: 0 });
    game.invite = null;
    game.phase = "countdown";
    game.phaseEndsAt = now + TAG_COUNTDOWN_MS;
    game.itId = [...game.players.keys()][0] ?? null;
    return { ok: true, game };
  }

  tick(room: string, now: number, poses: Map<number, { x: number; z: number }>): TagGame | null {
    const game = this.games.get(room);
    if (!game) return null;
    for (const [id, pose] of poses) {
      const player = game.players.get(id);
      if (player) Object.assign(player, pose);
    }
    if (game.phase === "invite" && now >= game.phaseEndsAt) {
      game.phase = "idle";
      game.invite = null;
    } else if (game.phase === "countdown" && now >= game.phaseEndsAt) {
      game.phase = "playing";
      game.startedAt = now;
      game.phaseEndsAt = now + TAG_ROUND_MS;
      if (game.itId != null) {
        const it = game.players.get(game.itId);
        if (it) it.immuneUntil = now + TAG_IMMUNITY_MS;
      }
    } else if (game.phase === "playing") {
      const it = game.itId != null ? game.players.get(game.itId) : null;
      if (now >= game.phaseEndsAt) {
        game.phase = "results";
        game.phaseEndsAt = now + 10_000;
      } else if (it) {
        for (const other of game.players.values()) {
          if (other.id === it.id) continue;
          if (now < other.immuneUntil) continue;
          if (Math.hypot(it.x - other.x, it.z - other.z) <= TAG_TOUCH_RANGE_M) {
            game.itId = other.id;
            other.immuneUntil = now + TAG_IMMUNITY_MS;
            break;
          }
        }
      }
    } else if (game.phase === "results" && now >= game.phaseEndsAt) {
      this.games.delete(room);
      return null;
    }
    return game;
  }

  accrue(room: string, dtMs: number): void {
    const game = this.games.get(room);
    if (!game || game.phase !== "playing" || game.itId == null) return;
    const it = game.players.get(game.itId);
    if (it) it.itMs += Math.max(0, dtMs);
  }

  quit(room: string, playerId: number): void {
    const game = this.games.get(room);
    if (!game) return;
    game.players.delete(playerId);
    if (game.itId === playerId) game.itId = [...game.players.keys()][0] ?? null;
    if (game.players.size < 2) this.games.delete(room);
  }

  results(game: TagGame): TagResultRow[] {
    return [...game.players.values()]
      .map((p) => ({ id: p.id, name: p.name, itMs: p.itMs }))
      .sort((a, b) => a.itMs - b.itMs || a.name.localeCompare(b.name));
  }
}
