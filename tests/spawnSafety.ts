import { readFileSync } from "node:fs";
import { OrbitCamera } from "../src/camera/orbit.ts";
import { createPlayer, PLAYER } from "../src/player/controller.ts";
import { buildLandmarks } from "../src/render/landmarks/build.ts";
import type { PropsFile } from "../src/render/props/schema.ts";
import { solidPosts } from "../src/render/props/scene.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision } from "../src/world/propCollision.ts";
import type { WorldData } from "../src/world/types.ts";
import { distances } from "./reachability.ts";

/** The campus collision with barriers, water and the solid props on, as in the game. */
export function gameCollision(world: WorldData): PropCollision {
  const collision = new PropCollision(new FootprintCollision(world, buildLandmarks(world)));
  const file = JSON.parse(readFileSync("public/data/props.json", "utf8")) as PropsFile;
  collision.setPosts(solidPosts(file, collision));
  return collision;
}

export interface Spot {
  x: number;
  z: number;
  yaw: number;
}

/** Why a spot is not a safe place to appear, or null when it is safe. `walk` is the walking distance from the main spawn. */
export function unsafeReason(collision: PropCollision, walk: (x: number, z: number) => number, s: Spot): string | null {
  if (collision.waterAt(s.x, s.z)) return "in water";
  const player = createPlayer(collision, s.x, s.z, s.yaw);
  if (Math.hypot(player.position.x - s.x, player.position.z - s.z) > 0.01) return "inside a solid or moved on creation";
  if (!(walk(s.x, s.z) >= 0)) return "not reachable on foot from the main spawn";
  let open = false;
  for (let k = 0; k < 8 && !open; k++) {
    const a = (k * Math.PI) / 4;
    const from = { x: s.x, y: collision.terrainHeight(s.x, s.z), z: s.z };
    const tx = s.x + Math.sin(a) * 8;
    const tz = s.z - Math.cos(a) * 8;
    open = collision.sweepCapsule(from, { x: tx, y: collision.terrainHeight(tx, tz), z: tz }, PLAYER.radius, PLAYER.height).length === 0;
  }
  if (!open) return "no open space to walk";
  const orbit = new OrbitCamera(s.yaw);
  for (const aspect of [1280 / 720, 390 / 844]) {
    const { eye, target } = orbit.place(player.position, collision, aspect);
    if (Math.abs(Math.hypot(eye.x - target.x, eye.y - target.y, eye.z - target.z) - orbit.preset().distance) > 0.01) return "camera clipped, avatar hidden";
  }
  return null;
}

export const mainWalk = (world: WorldData): ((x: number, z: number) => number) =>
  distances(new FootprintCollision(world, buildLandmarks(world)), world, PLAY_SPAWN.x, PLAY_SPAWN.z);
