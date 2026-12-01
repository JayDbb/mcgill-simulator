/**
 * ART-107: on the real pack, no spot the player can reach may hold them. A teleport costs a few
 * milliseconds (it also checks for room), so checks take every Nth spot; ROBUSTNESS=full takes all.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { closestOnSegment } from "../src/core/geometry2d.ts";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer, teleportPlayer, type PlayerState } from "../src/player/controller.ts";
import { solidPosts } from "../src/render/props/scene.ts";
import type { PropsFile } from "../src/render/props/schema.ts";
import { seeded } from "../src/render/props/kit.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PropCollision, type Post } from "../src/world/propCollision.ts";
import type { WorldData } from "../src/world/types.ts";
import { PROPS_PATHS } from "../tools/pipeline/props/paths.ts";
import { loadRealWorld } from "./helpers.ts";
import { gameCampus } from "./robustness.ts";

const file = JSON.parse(readFileSync(PROPS_PATHS.output, "utf8")) as PropsFile;
/** A spot is escapable when walking straight for a while in some direction gets this far. */
const ESCAPE = 0.5;
const full = process.env.ROBUSTNESS === "full";
const every = <T>(items: T[], n: number): T[] => full ? items : items.filter((_, i) => i % n === 0);

let world: WorldData;
let collision: PropCollision<FootprintCollision>;
let posts: Post[];

beforeAll(async () => {
  const pack = await loadRealWorld();
  // Landmarks stand in for their footprints, as in the game.
  const campus = gameCampus(pack);
  world = campus.drawn;
  collision = new PropCollision(new FootprintCollision(pack, campus.overrides));
  posts = solidPosts(file, collision);
  collision.setPosts(posts);
});

function canMove(state: PlayerState): boolean {
  for (let direction = 0; direction < 16; direction++) {
    let now = state;
    const intent = { forward: 1, right: 0, sprint: false, jump: false, cameraYaw: (direction / 16) * Math.PI * 2 };
    for (let i = 0; i < 40; i++) {
      now = stepPlayer(now, intent, collision, world.bounds, FIXED_DT);
      if (Math.hypot(now.position.x - state.position.x, now.position.z - state.position.z) >= ESCAPE) return true;
    }
  }
  return false;
}

/** Teleports to each spot; returns the accepted ones that hold the player. */
function trappedAt(spots: [number, number][]): { accepted: PlayerState[]; trapped: string[] } {
  const home = createPlayer(collision, PLAY_SPAWN.x, PLAY_SPAWN.z);
  const accepted: PlayerState[] = [];
  const trapped: string[] = [];
  for (const [x, z] of spots) {
    const state = teleportPlayer(home, x, z, collision, world.bounds);
    if (state === home) continue;
    accepted.push(state);
    if (!canMove(state)) trapped.push(`${x.toFixed(2)}, ${z.toFixed(2)}`);
  }
  return { accepted, trapped };
}

const around = (post: Post): [number, number][] => {
  const { x2 = post.x, z2 = post.z } = post;
  const ends = post.x2 === undefined ? [[post.x, post.z]] : [[post.x, post.z], [(post.x + x2) / 2, (post.z + z2) / 2], [x2, z2]];
  const contact = post.radius + PLAYER.radius;
  return ends.flatMap(([cx, cz]) => [0.5, contact - 0.03, contact + 0.005, contact + 0.15].flatMap((reach) =>
    Array.from({ length: 12 }, (_, i): [number, number] => {
      const angle = (i / 12) * Math.PI * 2;
      return [cx! + Math.cos(angle) * reach, cz! + Math.sin(angle) * reach];
    })));
};

/** Distance from a point to the nearest building wall, searching only walls that could matter. */
function wallWithin(x: number, z: number, reach: number): boolean {
  return world.buildings.some((b) => b.solid && b.rings.some((ring) => {
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length;
      const c = closestOnSegment(x, z, ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!);
      if (Math.hypot(x - c.x, z - c.z) < reach) return true;
    }
    return false;
  }));
}

describe("no-trap guarantee on the real pack", () => {
  it("never accepts a teleport next to a prop that the player cannot walk out of", () => {
    const { accepted, trapped } = trappedAt(every(posts.flatMap(around), 11));
    expect(accepted.length).toBeGreaterThan(full ? 20_000 : 2_000);
    expect(trapped).toEqual([]);
  }, 1_800_000);

  it("never accepts a teleport along a wall that the player cannot walk out of", () => {
    const spots: [number, number][] = [];
    for (const ring of world.buildings.filter((b) => b.solid).flatMap((b) => b.rings)) {
      for (let i = 0; i < ring.length; i += 2) {
        const j = (i + 2) % ring.length;
        const [ax, az, bx, bz] = [ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!];
        const length = Math.hypot(bx - ax, bz - az);
        for (let s = 0; s < length; s += 2) {
          for (const side of [-1, 1]) {
            const t = s / length;
            const off = (PLAYER.radius + 0.005) * side;
            spots.push([ax + (bx - ax) * t - ((bz - az) / length) * off, az + (bz - az) * t + ((bx - ax) / length) * off]);
          }
        }
      }
    }
    const { accepted, trapped } = trappedAt(every(spots, 7));
    expect(accepted.length).toBeGreaterThan(full ? 5_000 : 700);
    expect(trapped).toEqual([]);
  }, 1_800_000);

  it("never traps a player who walks, sprints and jumps among props, above all beside walls", () => {
    const random = seeded(7);
    // Every prop near a wall, and a spread of the others.
    const chosen = posts.filter((p, i) => i % 12 === 0 || wallWithin(p.x, p.z, p.radius + 2));
    const trapped: string[] = [];
    let walks = 0;
    const home = createPlayer(collision, PLAY_SPAWN.x, PLAY_SPAWN.z);
    for (const post of chosen) {
      let state = home;
      for (let i = 0; i < 12 && state === home; i++) {
        state = teleportPlayer(home, post.x + random() * 3 - 1.5, post.z + random() * 3 - 1.5, collision, world.bounds);
      }
      if (state === home) continue;
      walks++;
      const toward = Math.atan2(post.x - state.position.x, -(post.z - state.position.z));
      for (let leg = 0; leg < 6; leg++) {
        const yaw = toward + (leg === 0 ? 0 : random() * Math.PI * 2);
        const intent = { forward: 1, right: 0, sprint: random() < 0.5, jump: random() < 0.4, cameraYaw: yaw };
        for (let i = 0; i < 40; i++) state = stepPlayer(state, intent, collision, world.bounds, FIXED_DT);
        // Let any jump land before asking whether the player can still get away.
        for (let i = 0; i < 60; i++) state = stepPlayer(state, { ...intent, forward: 0, jump: false }, collision, world.bounds, FIXED_DT);
        if (!canMove(state)) {
          trapped.push(`${state.position.x.toFixed(2)}, ${state.position.z.toFixed(2)}`);
          break;
        }
      }
    }
    expect(walks).toBeGreaterThan(200);
    expect(trapped).toEqual([]);
  }, 1_800_000);
});
