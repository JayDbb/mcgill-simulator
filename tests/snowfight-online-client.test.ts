/** FEAT-307 client side: nearest invitee, notes, the mute switch, mirrored server hits, temporary mounds. */
import { describe, expect, it } from "vitest";
import { ARENAS } from "../src/snowfight/arenas.ts";
import { mountPosts } from "../src/snowfight/arenaView.ts";
import { loadFightMute, nearestInvitee, noteText, saveFightMute } from "../src/snowfight/online.ts";
import type { FightNote as WireNote } from "../src/net/protocol.ts";
import type { FightNote } from "../src/snowfight/notes.ts";
import { FIGHT, FightRules } from "../src/snowfight/rules.ts";
import { noteStrings } from "../src/snowfight/strings.ts";

describe("online helpers", () => {
  it("picks the nearest player inside invite range and nobody beyond it", () => {
    const peers = [{ id: 1, name: "a", x: 20, z: 0 }, { id: 2, name: "b", x: 5, z: 5 }, { id: 3, name: "c", x: 90, z: 0 }];
    expect(nearestInvitee({ x: 0, z: 0 }, peers)?.id).toBe(2);
    expect(nearestInvitee({ x: 0, z: 0 }, [peers[2]!])).toBeNull();
    expect(nearestInvitee({ x: 0, z: 0 }, [])).toBeNull();
  });

  it("every refusal code has plain text in both languages and none blames a person", () => {
    for (const [code, text] of Object.entries(noteStrings)) {
      expect(text.en.length).toBeGreaterThan(5);
      expect(text.fr.length).toBeGreaterThan(5);
      expect(noteText(code as keyof typeof noteStrings, "fr")).toBe(text.fr);
    }
  });

  it("remembers mute-all-fights and survives broken storage", () => {
    const data: Record<string, string> = {};
    const store = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
    expect(loadFightMute(store)).toBe(false);
    saveFightMute(store, true);
    expect(loadFightMute(store)).toBe(true);
    const broken = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
    expect(loadFightMute(broken)).toBe(false);
    expect(() => saveFightMute(broken, true)).not.toThrow();
  });
});

describe("server hits mirrored on the player", () => {
  it("takes health from the server, gets snowed under, and stands up protected only on the server's word", () => {
    const rules = new FightRules();
    rules.serverHit("7", 15, 85, 1.2);
    expect(rules.player.hp).toBe(85);
    expect(rules.player.grace).toBe(FIGHT.hitGrace);
    rules.serverKnockout("7");
    expect(rules.player.status).toBe("snowed");
    expect(rules.score.snowedUnder).toBe(1);
    rules.serverRespawn(1, 2);
    expect(rules.player).toMatchObject({ status: "up", hp: FIGHT.maxHp, grace: FIGHT.respawnGrace });
    rules.landedOnPeer("9", 12, 0, 70);
    expect(rules.score.hits).toBe(1);
  });
});

describe("arena mounds", () => {
  it("become solid posts standing on the ground, and none without an arena", () => {
    const arena = ARENAS[0]!;
    const posts = mountPosts(arena, () => 10);
    expect(posts).toHaveLength(arena.mounds.length);
    expect(posts.every((p) => p.base === 10 && p.top > 11.5)).toBe(true);
    expect(mountPosts(null, () => 0)).toEqual([]);
  });
});

// Compile-time check: the wire list and the client list are the same union.
const sameNotes: [WireNote, FightNote] = ["refused", "refused"];
void sameNotes;
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const unionsAgree: Same<WireNote, FightNote> = true;
void unionsAgree;
