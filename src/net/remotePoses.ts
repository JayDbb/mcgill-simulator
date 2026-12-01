/**
 * FEAT-301.4: interpolate remote poses and cull by interest / distance.
 */
import type { Bounds } from "../core/coords.ts";
import type { PlayerState } from "../player/controller.ts";
import { decodePose } from "../player/poseCodec.ts";
import type { MpPeer } from "./mpClient.ts";

export const MAX_VISIBLE_REMOTES = 120;
export const LABEL_RANGE_M = 90;
/** Beyond this, remotes are hidden (interest management). */
export const CULL_RANGE_M = 220;

export interface RemoteView {
  id: number;
  publicId: string;
  name: string;
  state: PlayerState;
  /** Distance from the local player. */
  distance: number;
  showLabel: boolean;
}

interface Sample {
  state: PlayerState;
  at: number;
}

/**
 * Holds the latest decoded samples per peer and returns interpolated views for drawing.
 */
export class RemotePoseBuffer {
  private readonly samples = new Map<number, Sample>();
  private readonly meta = new Map<number, { publicId: string; name: string }>();

  forget(id: number): void {
    this.samples.delete(id);
    this.meta.delete(id);
  }

  clear(): void {
    this.samples.clear();
    this.meta.clear();
  }

  ingest(peers: Iterable<MpPeer>, bounds: Bounds, now: number): void {
    const live = new Set<number>();
    for (const peer of peers) {
      live.add(peer.id);
      this.meta.set(peer.id, { publicId: peer.publicId, name: peer.name });
      if (!peer.lastPose) continue;
      const state = decodePose(peer.lastPose, bounds);
      if (!state) continue;
      this.samples.set(peer.id, { state, at: now });
    }
    for (const id of [...this.samples.keys()]) if (!live.has(id)) this.forget(id);
  }

  /** Nearest remotes within cull range, capped at MAX_VISIBLE_REMOTES. */
  views(local: { x: number; z: number }, now: number, hidePlayers: boolean): RemoteView[] {
    if (hidePlayers) return [];
    const out: RemoteView[] = [];
    for (const [id, sample] of this.samples) {
      const meta = this.meta.get(id);
      if (!meta) continue;
      const dx = sample.state.position.x - local.x;
      const dz = sample.state.position.z - local.z;
      const distance = Math.hypot(dx, dz);
      if (distance > CULL_RANGE_M) continue;
      // Hold the last sample briefly so short gaps do not pop the avatar.
      if (now - sample.at > 1500) continue;
      out.push({
        id,
        publicId: meta.publicId,
        name: meta.name,
        state: sample.state,
        distance,
        showLabel: distance <= LABEL_RANGE_M,
      });
    }
    out.sort((a, b) => a.distance - b.distance);
    return out.slice(0, MAX_VISIBLE_REMOTES);
  }
}
