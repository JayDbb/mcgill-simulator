/** Only opponents' snowballs lower the player's health: falls, water, stairs, crashes, ski falls, walls and the player's own balls do not. */
import { describe, expect, it } from "vitest";
import { FootprintCollision } from "../src/world/collision.ts";
import { createSnowballs, type SnowballState } from "../src/activities/snowball.ts";
import { SnowFight } from "../src/snowfight/fight.ts";
import type { PlayerState } from "../src/player/controller.ts";
import { flatWorld } from "./helpers.ts";

const collision = new FootprintCollision(flatWorld());
const bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
const base = { position: { x: 0, y: 0, z: 0 }, verticalSpeed: 0, mounted: false } as unknown as PlayerState;

const own: SnowballState = {
  ...createSnowballs(),
  puffs: [{ position: { x: 0, y: 1, z: 0 }, age: 0 }],
};

const cases: Array<[string, Partial<PlayerState> & Record<string, unknown>, SnowballState]> = [
  ["a long fall", { position: { x: 0, y: 30, z: 0 }, verticalSpeed: -40 }, createSnowballs()],
  ["landing hard", { position: { x: 0, y: 0, z: 0 }, verticalSpeed: -60 }, createSnowballs()],
  ["deep water", { position: { x: 0, y: -3, z: 0 }, verticalSpeed: -2 }, createSnowballs()],
  ["stairs", { position: { x: 0, y: 4, z: 0 }, verticalSpeed: -8 }, createSnowballs()],
  ["a bike crash", { mounted: true, verticalSpeed: -20 }, createSnowballs()],
  ["a ski fall", { position: { x: 0, y: 12, z: 0 }, verticalSpeed: -25 }, createSnowballs()],
  ["a wall", { position: { x: 50, y: 0, z: 50 } }, createSnowballs()],
  ["the player's own ball bursting at the feet", {}, own],
];

describe("only snow lowers health", () => {
  for (const [name, patch, snow] of cases) {
    it(`${name} changes health by 0`, () => {
      let player = { ...base, ...patch } as PlayerState;
      const fight = new SnowFight({
        collision, bounds, player: () => player, setPlayer: (s) => { player = s; },
        running: () => true, students: () => [], playerSnow: () => snow, dropHand: () => {},
        cameraYaw: () => 0, sound: () => {}, storage: null,
      });
      fight.choose(true);
      for (let i = 0; i < 600; i++) fight.step(1 / 60);
      expect(fight.hud().hp).toBe(100);
      expect(fight.rules.score.hits).toBe(0);
      expect(fight.rules.log.events.filter((e) => e.type === "hit")).toHaveLength(0);
    });
  }
});
