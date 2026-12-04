/** FEAT-307 client side: the mute switch, online mode of the fight, mirrored server hits. */
import { describe, expect, it } from "vitest";
import { loadFightMute, saveFightMute } from "../src/snowfight/online.ts";
import { FIGHT, FightRules } from "../src/snowfight/rules.ts";
import { onlineStrings } from "../src/snowfight/strings.ts";

describe("online helpers", () => {
  it("the mute switch has plain text in both languages", () => {
    for (const text of Object.values(onlineStrings)) {
      expect(text.en.length).toBeGreaterThan(5);
      expect(text.fr.length).toBeGreaterThan(5);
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
