/**
 * FEAT-301.4: interpolate remote poses and cull by interest / distance.
 */
import type { Bounds } from "../core/coords.ts";
import type { PlayerState } from "../player/controller.ts";
import { decodeActivity, decodePose } from "../player/poseCodec.ts";
import type { MpPeer } from "./mpClient.ts";

export const MAX_VISIBLE_REMOTES = 120;
export const LABEL_RANGE_M = 90;
/** Beyond this, remotes are hidden (interest management). */
export const CULL_RANGE_M = 220;
/** Drop a remote when no fresh sample arrives within this window. */
export const STALE_MS = 1500;
/** Render delay so we usually interpolate between two known samples. */
export const INTERP_DELAY_MS = 100;

export interface RemoteView {
  id: number;
  publicId: string;
  name: string;
  /** Saved look code. Blank draws the default outfit. */
  look: string;
  state: PlayerState;
  /** Activity code of the latest pose (poseActivity.ts); 0 from old clients. */
  activity: number;
  /** Distance from the local player. */
  distance: number;
  showLabel: boolean;
}

interface Sample {
  state: PlayerState;
  at: number;
  activity: number;
}

interface Track {
  publicId: string;
  name: string;
  look: string;
  prev: Sample | null;
  next: Sample;
}

function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function mixState(a: PlayerState, b: PlayerState, t: number): PlayerState {
  const u = Math.max(0, Math.min(1, t));
  return {
    ...b,
    position: {
      x: a.position.x + (b.position.x - a.position.x) * u,
      y: a.position.y + (b.position.y - a.position.y) * u,
      z: a.position.z + (b.position.z - a.position.z) * u,
    },
    facing: lerpAngle(a.facing, b.facing, u),
    verticalSpeed: a.verticalSpeed + (b.verticalSpeed - a.verticalSpeed) * u,
  };
}

/**
 * Holds recent decoded samples per peer and returns interpolated views for drawing.
 */
export class RemotePoseBuffer {
  private readonly tracks = new Map<number, Track>();

  forget(id: number): void {
    this.tracks.delete(id);
  }

  clear(): void {
    this.tracks.clear();
  }

  // Samples are timed by `lastPoseAt`; callers still pass their clock.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  ingest(peers: Iterable<MpPeer>, bounds: Bounds, _now: number): void {
    const live = new Set<number>();
    for (const peer of peers) {
      live.add(peer.id);
      if (!peer.lastPose) continue;
      const state = decodePose(peer.lastPose, bounds);
      if (!state) continue;
      const at = peer.lastPoseAt;
      const activity = decodeActivity(peer.lastPose);
      const existing = this.tracks.get(peer.id);
      if (!existing) {
        this.tracks.set(peer.id, {
          publicId: peer.publicId,
          name: peer.name,
          look: peer.look ?? "",
          prev: null,
          next: { state, at, activity },
        });
        continue;
      }
      existing.publicId = peer.publicId;
      existing.name = peer.name;
      existing.look = peer.look ?? existing.look;
      // Only advance the sample window when the peer actually sent a newer pose.
      if (at > existing.next.at) {
        existing.prev = existing.next;
        existing.next = { state, at, activity };
      } else if (at === existing.next.at) {
        existing.next = { state, at, activity };
      }
    }
    for (const id of [...this.tracks.keys()]) if (!live.has(id)) this.forget(id);
  }

  /** Nearest remotes within cull range, capped at MAX_VISIBLE_REMOTES. */
  views(local: { x: number; z: number }, now: number, hidePlayers: boolean): RemoteView[] {
    if (hidePlayers) return [];
    const renderAt = now - INTERP_DELAY_MS;
    const out: RemoteView[] = [];
    for (const [id, track] of this.tracks) {
      if (now - track.next.at > STALE_MS) continue;
      const state = this.sampleAt(track, renderAt);
      const dx = state.position.x - local.x;
      const dz = state.position.z - local.z;
      const distance = Math.hypot(dx, dz);
      if (distance > CULL_RANGE_M) continue;
      out.push({
        id,
        publicId: track.publicId,
        name: track.name,
        look: track.look,
        state,
        activity: track.next.activity,
        distance,
        showLabel: distance <= LABEL_RANGE_M,
      });
    }
    out.sort((a, b) => a.distance - b.distance);
    return out.slice(0, MAX_VISIBLE_REMOTES);
  }

  private sampleAt(track: Track, renderAt: number): PlayerState {
    const { prev, next } = track;
    if (!prev || next.at <= prev.at) return next.state;
    if (renderAt <= prev.at) return prev.state;
    if (renderAt >= next.at) return next.state;
    return mixState(prev.state, next.state, (renderAt - prev.at) / (next.at - prev.at));
  }
}
