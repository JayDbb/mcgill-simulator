/** FEAT-301.5: remote bodies exist only once a remote player has to be drawn. */
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_VISIBLE_REMOTES, type RemoteView } from "../src/net/remotePoses.ts";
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
