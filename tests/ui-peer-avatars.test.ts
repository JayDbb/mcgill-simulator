/** FEAT-301.5: remote bodies exist only once a remote player has to be drawn. */
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_VISIBLE_REMOTES, type RemoteView } from "../src/net/remotePoses.ts";
import { ACTIVITY } from "../src/player/poseActivity.ts";
import { PeerAvatarPool } from "../src/ui/social/peerAvatars.ts";

const view = (id: number): RemoteView => ({
  id,
  publicId: `p${id}`,
  name: `Peer ${id}`,
  look: "",
  state: { position: { x: id, y: 0, z: 0 }, facing: 0 } as RemoteView["state"],
  activity: 0,
  distance: id,
  showLabel: true,
});

afterEach(() => vi.unstubAllGlobals());

describe("FEAT-301.5 peer avatar pool", () => {
  it("makes no bodies or labels until needed, then reuses them up to the cap", () => {
    const labels: unknown[] = [];
    vi.stubGlobal("document", { createElement: () => ({ className: "", hidden: false, textContent: "" }) });
    const host = { append: (label: unknown) => labels.push(label) } as unknown as HTMLElement;
    const pool = new PeerAvatarPool(new THREE.PerspectiveCamera(), host);
    pool.sync([], false);
    expect(pool.root.children).toHaveLength(0);
    expect(labels).toHaveLength(0);

    pool.sync([view(1), view(2)], true);
    expect(pool.root.children.map((body) => body.visible)).toEqual([true, true]);
    expect(pool.root.children[0]!.children[0]!.name).toBe("winter-student");
    pool.sync([view(3)], true);
    expect(pool.root.children.map((body) => body.visible)).toEqual([true, false]);
    expect(labels).toHaveLength(2);

    pool.sync(Array.from({ length: MAX_VISIBLE_REMOTES + 5 }, (_, i) => view(i)), true);
    expect(pool.root.children).toHaveLength(MAX_VISIBLE_REMOTES);
    expect(labels).toHaveLength(MAX_VISIBLE_REMOTES);
  });
});

describe("peer vehicles and tools (peerGear)", () => {
  const rig = () => {
    vi.stubGlobal("document", { createElement: () => ({ className: "", hidden: false, textContent: "" }) });
    const host = { append: () => {} } as unknown as HTMLElement;
    return new PeerAvatarPool(new THREE.PerspectiveCamera(), host);
  };
  const doing = (id: number, activity: number, mounted = false): RemoteView => ({
    ...view(id),
    activity,
    state: { position: { x: id * 3, y: 0, z: 0 }, facing: 0, mounted } as RemoteView["state"],
  });
  const named = (pool: PeerAvatarPool, name: string): THREE.Object3D[] => {
    const found: THREE.Object3D[] = [];
    pool.root.traverse((o) => { if (o.name === name) found.push(o); });
    return found;
  };
  const instances = (pool: PeerAvatarPool, name: string): THREE.InstancedMesh | undefined => named(pool, name)[0] as THREE.InstancedMesh | undefined;

  it("creates no vehicle or tool mesh until a peer is in that activity", () => {
    const pool = rig();
    pool.sync([view(1), view(2)], false);
    expect(named(pool, "peer-gear")).toEqual([]);
    expect(pool.root.children).toHaveLength(2);
  });

  it("makes the sled, ski gear, racket and canopy lazily as shared instances and hides them again", () => {
    const pool = rig();
    pool.sync([doing(1, ACTIVITY.sled), doing(2, ACTIVITY.sled)], false);
    const sleds = instances(pool, "peer-sleds")!;
    expect(sleds.count).toBe(2);
    expect(instances(pool, "peer-ski-gear")).toBeUndefined();
    pool.sync([doing(1, ACTIVITY.skiDownhill), doing(2, ACTIVITY.tennis), doing(3, ACTIVITY.glider)], false);
    expect(sleds.visible).toBe(false);
    expect(instances(pool, "peer-ski-gear")!.count).toBe(8);
    expect(instances(pool, "peer-rackets")!.count).toBe(1);
    expect(instances(pool, "peer-canopies")!.count).toBe(1);
    pool.sync([view(1)], false);
    for (const name of ["peer-ski-gear", "peer-rackets", "peer-canopies"]) expect(instances(pool, name)!.visible).toBe(false);
  });

  it("seats a sledder back on the sled", () => {
    const pool = rig();
    pool.sync([doing(1, ACTIVITY.sled)], false);
    expect(named(pool, "winter-student")[0]!.position.z).toBeGreaterThan(0.2);
  });

  it("draws a bike mesh only for a mounted peer, at most two at a time", () => {
    const pool = rig();
    pool.sync([doing(1, ACTIVITY.none, true), doing(2, ACTIVITY.none, true), doing(3, ACTIVITY.none, true), view(4)], false);
    expect(named(pool, "peer-bike").filter((b) => b.visible)).toHaveLength(2);
    pool.sync([view(1)], false);
    expect(named(pool, "peer-bike").filter((b) => b.visible)).toHaveLength(0);
  });
});
