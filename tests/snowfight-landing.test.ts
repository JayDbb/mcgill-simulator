/** The player's snowball, swept at the real speed, lands on a student placed along the aim line (FEAT-226). */
import { describe, expect, it } from "vitest";
import { FootprintCollision } from "../src/world/collision.ts";
import { createSnowballs, SNOWBALL, stepSnowballs, throwSnowball, type Body, type SnowballState } from "../src/activities/snowball.ts";
import { createOpponent, hitOpponent, OPPONENTS, stepOpponent, type Opponent, type OpponentEnv } from "../src/snowfight/opponents.ts";
import { damageForSize } from "../src/snowfight/rules.ts";
import { flatWorld } from "./helpers.ts";

const collision = new FootprintCollision(flatWorld());
const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
const feet = { x: 0, y: 0, z: 0 };
const rng = () => 0.5;
const env: OpponentEnv = {
  player: { x: 0, y: 0, z: 0, targetable: false }, difficulty: "easy", random: rng,
  move: (fx, fz) => ({ x: fx, z: fz }), clearLine: () => true, heightAt: () => 0,
};
const bodyOf = (o: Opponent): Body => ({ x: o.x, y: o.y, z: o.z, radius: OPPONENTS.hitRadius, height: o.mode === "down" ? 0.5 : OPPONENTS.height });

/** Throws one ball due north (yaw 0, level) and flies it at `dt`; returns the first puff position if it burst on the body. */
function fly(student: Opponent, dt: number): { x: number; y: number; z: number } | null {
  let snow: SnowballState = { ...createSnowballs(), hand: "ready", packed: 1 };
  snow = throwSnowball(snow, feet, 0, SNOWBALL.restPitch, collision, 1);
  for (let t = 0; t < 3 && snow.balls.length > 0; t += dt) {
    snow = stepSnowballs(snow, collision, bounds, dt, [bodyOf(student)]);
    const puff = snow.puffs.find((p) => p.age === 0);
    if (puff) {
      const near = Math.hypot(puff.position.x - student.x, puff.position.z - student.z) <= OPPONENTS.hitRadius + 0.2;
      return near ? puff.position : null;
    }
  }
  return null;
}

describe("the player's ball lands on a student", () => {
  for (const dt of [1 / 60, 1 / 30]) {
    for (const d of [10, 20, 40]) {
      it(`hits and knocks out a student ${d} m ahead at ${Math.round(1 / dt)} Hz`, () => {
        let s = createOpponent("s", -1, 0, 0, -d, rng);
        const hits: number[] = [];
        for (let i = 0; i < 30 && s.mode !== "down"; i++) {
          expect(fly(s, dt), `throw ${i}`).not.toBeNull();
          const out = hitOpponent(s, damageForSize(1));
          if (out.result !== "protected") hits.push(out.opponent.fighter.hp);
          s = out.opponent;
          for (let t = 0; t < 0.5 && s.mode !== "down"; t += 1 / 60) s = stepOpponent(s, env, 1 / 60).opponent;
        }
        expect(hits.length).toBeGreaterThan(1);
        expect(s.mode).toBe("down");
        expect(s.fighter.hp).toBe(0);
        expect(s.snow).toBe(1);
      });
    }
  }

  it("misses a student standing beside the line", () => {
    for (const dt of [1 / 60, 1 / 30]) {
      expect(fly(createOpponent("s", -1, 3, 0, -20, rng), dt)).toBeNull();
    }
  });
});
