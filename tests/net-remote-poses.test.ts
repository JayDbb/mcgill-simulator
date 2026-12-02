/** FEAT-301.4: interest cull, interpolation and remote pose views. */
import { describe, expect, it } from "vitest";
import { campusBounds } from "../src/core/coords.ts";
import type { MpPeer } from "../src/net/mpClient.ts";
import {
  CULL_RANGE_M,
  INTERP_DELAY_MS,
  LABEL_RANGE_M,
  MAX_VISIBLE_REMOTES,
  RemotePoseBuffer,
  STALE_MS,
} from "../src/net/remotePoses.ts";
import { createPlayer } from "../src/player/controller.ts";
import { encodePose } from "../src/player/poseCodec.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { flatWorld } from "./helpers.ts";

function peer(id: number, x: number, z: number, at: number, name = `P${id}`): MpPeer {
  const world = flatWorld();
  const collision = new FootprintCollision(world);
  const state = createPlayer(collision, x, z);
  return {
    id,
    publicId: String(id).padStart(22, "0"),
    name,
    lastPose: encodePose(state, campusBounds()),
    lastPoseAt: at,
  };
}

describe("FEAT-301.4 remote poses", () => {
  it("culls distant remotes and caps visible count", () => {
    const buffer = new RemotePoseBuffer();
    const peers = [
      peer(1, 10, 0, 1000),
      peer(2, CULL_RANGE_M + 40, 0, 1000),
      peer(3, LABEL_RANGE_M - 5, 0, 1000, "Near"),
    ];
    buffer.ingest(peers, campusBounds(), 1000);
    const views = buffer.views({ x: 0, z: 0 }, 1000, false);
    expect(views.map((v) => v.id)).toEqual([1, 3]);
    expect(views.find((v) => v.id === 3)?.showLabel).toBe(true);
    expect(views.find((v) => v.id === 1)?.showLabel).toBe(true);
  });

  it("hides everyone when hidePlayers is set and respects the pool cap", () => {
    const buffer = new RemotePoseBuffer();
    const peers = Array.from({ length: MAX_VISIBLE_REMOTES + 20 }, (_, i) => peer(i + 1, i * 0.5, 0, 50));
    buffer.ingest(peers, campusBounds(), 50);
    expect(buffer.views({ x: 0, z: 0 }, 50, true)).toEqual([]);
    expect(buffer.views({ x: 0, z: 0 }, 50, false)).toHaveLength(MAX_VISIBLE_REMOTES);
  });

  it("interpolates between samples and drops stale remotes", () => {
    const buffer = new RemotePoseBuffer();
    buffer.ingest([peer(1, 0, 0, 0)], campusBounds(), 0);
    buffer.ingest([peer(1, 10, 0, 100)], campusBounds(), 100);
    const mid = buffer.views({ x: 0, z: 0 }, 50 + INTERP_DELAY_MS, false)[0];
    expect(mid?.state.position.x).toBeGreaterThan(0);
    expect(mid?.state.position.x).toBeLessThan(10);

    expect(buffer.views({ x: 0, z: 0 }, 100 + STALE_MS + 1, false)).toEqual([]);
  });

  it("carries the pose activity code, and old frames read as none", () => {
    const buffer = new RemotePoseBuffer();
    const skier = peer(1, 10, 0, 1000);
    skier.lastPose![12] = 2;
    const old = peer(2, 20, 0, 1000);
    const odd = peer(3, 30, 0, 1000);
    odd.lastPose![12] = 250;
    buffer.ingest([skier, old, odd], campusBounds(), 1000);
    const views = buffer.views({ x: 0, z: 0 }, 1000, false);
    expect(views.map((v) => v.activity)).toEqual([2, 0, 0]);
  });
});
