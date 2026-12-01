/** The snowball as the avatar acts it: packed in both mitts and let go from the throwing hand. */
import { describe, expect, it } from "vitest";
import { Activities } from "../src/activities/activities.ts";
import { SNOWBALL } from "../src/activities/snowball.ts";
import { OrbitCamera } from "../src/camera/orbit.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, type PlayerState } from "../src/player/controller.ts";
import { Input } from "../src/player/input.ts";
import { createCharacter } from "../src/render/character/character.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

function game(cameraYaw = 0) {
  const collision = new FootprintCollision(flatWorld());
  const orbit = new OrbitCamera();
  orbit.yaw = cameraYaw;
  let player: PlayerState = createPlayer(collision, 4, 6, 0);
  const world = flatWorld();
  const activities = new Activities({
    input: new Input(new EventTarget() as unknown as Window), collision, bounds: world.bounds, orbit,
    t: () => "", player: () => player, setPlayer: (state) => { player = state; },
    canAct: () => true, winter: () => true, reducedMotion: () => false, sledBlocked: () => false,
  });
  const character = createCharacter(collision, "red");
  /** One fixed step, as main.ts takes it. */
  const step = () => {
    activities.stepSnow(player, FIXED_DT);
    character.step(player, FIXED_DT, undefined, activities.snowAction());
    character.update(player.position, activities.drawnFacing(player.facing), 1);
    const left = character.hand("L");
    const right = character.hand("R");
    return { left, right, snow: activities.snowState() };
  };
  const run = (seconds: number) => Array.from({ length: Math.round(seconds / FIXED_DT) }, step);
  return { activities, character, step, run, player: () => player };
}

const apart = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe("snowball animation", () => {
  it("pats the snow between both mitts in front of the chest while packing", () => {
    const g = game();
    g.run(0.5);
    g.activities.pressSnowball();
    const frames = g.run(SNOWBALL.packSeconds - 0.05).slice(14);
    const gaps = frames.map((f) => apart(f.left, f.right));
    for (const [i, f] of frames.entries()) {
      expect(gaps[i]).toBeLessThan(0.2);
      // Forward is -z.
      expect(g.player().position.z - f.right.z).toBeGreaterThan(0.22);
      expect(f.right.y - g.player().position.y).toBeGreaterThan(0.9);
    }
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(0.025);
  });

  it.each([0, 2.2])("winds up and lets the ball go from the throwing hand (camera %s)", (yaw) => {
    const g = game(yaw);
    g.activities.pressSnowball();
    const ready = g.run(SNOWBALL.packSeconds + 0.5).at(-1)!;
    expect(ready.snow.hand).toBe("ready");
    g.activities.pressSnowball();
    expect(g.activities.snowState().balls).toHaveLength(0);
    expect(g.activities.snowState().hand).toBe("throwing");
    const frames = g.run(SNOWBALL.windupSeconds + SNOWBALL.followSeconds + 0.4);
    const released = frames.findIndex((f) => f.snow.balls.length > 0);
    expect(Math.abs((released + 1) * FIXED_DT - SNOWBALL.windupSeconds)).toBeLessThan(FIXED_DT * 1.5);
    // The arm goes up and back first.
    expect(Math.max(...frames.slice(0, released).map((f) => f.right.y))).toBeGreaterThan(ready.right.y + 0.35);
    // At release the ball is in the mitt.
    expect(apart(frames[released]!.right, frames[released]!.snow.balls[0]!.position)).toBeLessThan(0.1);
    // It follows through, then the arm hangs again.
    expect(frames[released + 8]!.right.y).toBeLessThan(frames[released]!.right.y - 0.1);
    expect(frames.at(-1)!.right.y - g.player().position.y).toBeLessThan(1);
    expect(g.activities.snowAction()).toBeUndefined();
    expect(g.activities.drawnFacing(g.player().facing)).toBe(g.player().facing);
  });

  it("does not throw twice from one ball, and can pack again during the follow-through", () => {
    const g = game();
    g.activities.pressSnowball();
    g.run(1);
    g.activities.pressSnowball();
    g.activities.pressSnowball();
    g.run(SNOWBALL.windupSeconds + 0.05);
    expect(g.activities.snowState().balls.length + g.activities.snowState().puffs.length).toBe(1);
    g.activities.pressSnowball();
    expect(g.activities.snowState().hand).toBe("packing");
  });
});
