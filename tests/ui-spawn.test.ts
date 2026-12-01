/** UX-101.5: Roddick spawn and title transition easing. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OrbitCamera } from "../src/camera/orbit.ts";
import { toLocal } from "../src/core/coords.ts";
import { createPlayer } from "../src/player/controller.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import type { PropsFile } from "../src/render/props/schema.ts";
import { solidPosts } from "../src/render/props/scene.ts";
import { PLAY_SPAWN, TITLE_TRANSITION_SECONDS, easeInOutCubic } from "../src/ui/spawn.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import { loadRealWorld } from "./helpers.ts";

describe("UX-101.5 play spawn and transition", () => {
  it("places the player near Roddick Gates facing the Arts Building", () => {
    const roddick = toLocal({ lat: 45.50337, lon: -73.57468 });
    const arts = toLocal({ lat: 45.505233, lon: -73.577635 });
    expect(Math.hypot(PLAY_SPAWN.x - roddick.x, PLAY_SPAWN.z - roddick.z)).toBeLessThan(40);
    const expected = Math.atan2(arts.x - PLAY_SPAWN.x, -(arts.z - PLAY_SPAWN.z));
    expect(PLAY_SPAWN.facing).toBeCloseTo(expected, 5);
  });

  it("leaves the camera its full distance at the spawn, so the avatar shows", async () => {
    const world = await loadRealWorld();
    const collision = new PropCollision(new FootprintCollision(world, buildLandmarks(world)));
    const file = JSON.parse(readFileSync("public/data/props.json", "utf8")) as PropsFile;
    collision.setPosts(solidPosts(file, collision));
    const player = createPlayer(collision, PLAY_SPAWN.x, PLAY_SPAWN.z, PLAY_SPAWN.facing);
    expect(Math.hypot(player.position.x - PLAY_SPAWN.x, player.position.z - PLAY_SPAWN.z)).toBeLessThan(0.01);
    const orbit = new OrbitCamera(PLAY_SPAWN.facing);
    // A wide screen and a phone held upright.
    for (const aspect of [1280 / 720, 390 / 844]) {
      const { eye, target } = orbit.place(player.position, collision, aspect);
      expect(Math.hypot(eye.x - target.x, eye.y - target.y, eye.z - target.z)).toBeCloseTo(orbit.preset().distance, 2);
    }
  });

  it("eases the title cut with a cubic curve", () => {
    expect(TITLE_TRANSITION_SECONDS).toBeGreaterThan(0.5);
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
    expect(easeInOutCubic(0.25)).toBeLessThan(0.25);
  });
});
