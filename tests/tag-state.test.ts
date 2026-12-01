/** FEAT-305 / TEST-301.1: tag invite range, countdown, immunity, scoring. */
import { describe, expect, it } from "vitest";
import {
  TAG_COUNTDOWN_MS,
  TAG_INVITE_RANGE_M,
  TAG_IMMUNITY_MS,
  TAG_ROUND_MS,
  TagArena,
} from "../server/tag.ts";

const player = (id: number, x: number, z = 0) => ({
  id,
  publicId: String(id).padStart(22, "0"),
  name: `P${id}`,
  x,
  z,
  itMs: 0,
  immuneUntil: 0,
});

describe("FEAT-305 tag arena", () => {
  it("rejects far invites and runs a short round", () => {
    const arena = new TagArena();
    expect(arena.ask("campus", player(1, 0), 2, { x: TAG_INVITE_RANGE_M + 5, z: 0 }, 0).ok).toBe(false);
    expect(arena.ask("campus", player(1, 0), 2, { x: 5, z: 0 }, 0).ok).toBe(true);
    const joined = arena.answer("campus", 2, true, player(2, 5), 100);
    expect(joined.ok).toBe(true);
    let game = arena.tick("campus", 100 + TAG_COUNTDOWN_MS, new Map([
      [1, { x: 0, z: 0 }],
      [2, { x: 5, z: 0 }],
    ]));
    expect(game?.phase).toBe("playing");
    arena.accrue("campus", 500);
    game = arena.tick("campus", 100 + TAG_COUNTDOWN_MS + TAG_IMMUNITY_MS + 50, new Map([
      [1, { x: 0, z: 0 }],
      [2, { x: 1, z: 0 }],
    ]));
    expect(game?.itId).toBe(2);
    game = arena.tick("campus", 100 + TAG_COUNTDOWN_MS + TAG_ROUND_MS + 1, new Map());
    expect(game?.phase).toBe("results");
    expect(arena.results(game!).length).toBe(2);
  });
});
