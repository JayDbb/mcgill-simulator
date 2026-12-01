import type { Bounds } from "../core/coords.ts";
import { toLatLon, toLocal } from "../core/coords.ts";
import { FIXED_DT } from "../core/fixedStep.ts";
import type { WorldCollision } from "../world/types.ts";
import { createPlayer, stepPlayer, teleportPlayer, type PlayerState } from "./controller.ts";

/** SPEC.md §5.5 McGill adaptation candidates (decision FEAT-207.1). */
export interface DashCheckpoint {
  id: string;
  name: string;
  /** WGS84; converted by callers that have coords helpers. */
  lat: number;
  lon: number;
}

/** Building centroid (solid); dash uses the walkable approach beside PLAY_SPAWN. */
const RODDICK_GATE = toLocal({ lat: 45.50337, lon: -73.57468 });
const RODDICK_APPROACH = toLatLon({ x: RODDICK_GATE.x - 22, z: RODDICK_GATE.z + 10 });

/**
 * #decision FEAT-207.1: use the SPEC-recommended Campus Dash set.
 * Reversible by editing this list; Codex HUD may read the same ids.
 */
export const DASH_CHECKPOINTS: readonly DashCheckpoint[] = [
  // Was ~170 m NW of the gates and not standable at the building centre.
  { id: "roddick", name: "Roddick Gates", lat: RODDICK_APPROACH.lat, lon: RODDICK_APPROACH.lon },
  { id: "arts-steps", name: "Arts steps", lat: 45.50495, lon: -73.57735 },
  { id: "redpath-museum", name: "Redpath Museum", lat: 45.50435, lon: -73.57755 },
  { id: "y-intersection", name: "Y-Intersection", lat: 45.50455, lon: -73.57685 },
  { id: "three-bares", name: "Three Bares", lat: 45.50472, lon: -73.57615 },
] as const;

export interface CheckpointEvaluation {
  id: string;
  safe: boolean;
  reachable: boolean;
  reasons: string[];
}

/** True when the xz is standable, in bounds, and not in water. */
export function isCheckpointSafe(
  collision: WorldCollision,
  bounds: Bounds,
  x: number,
  z: number,
  probe: PlayerState,
): boolean {
  if (collision.waterAt(x, z)) return false;
  return teleportPlayer(probe, x, z, collision, bounds) !== probe;
}

/**
 * Steer from `from` toward (targetX, targetZ) for up to `maxSeconds`.
 * Reach means within `radius` metres of the target on the ground.
 */
export function canReachPoint(
  collision: WorldCollision,
  bounds: Bounds,
  from: PlayerState,
  targetX: number,
  targetZ: number,
  maxSeconds = 90,
  radius = 3,
): boolean {
  let state = from;
  const steps = Math.ceil(maxSeconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    const dx = targetX - state.position.x;
    const dz = targetZ - state.position.z;
    if (Math.hypot(dx, dz) <= radius && state.mode === "ground") return true;
    const yaw = Math.atan2(dx, -dz);
    state = stepPlayer(
      state,
      { forward: 1, right: 0, sprint: true, jump: false, cameraYaw: yaw },
      collision,
      bounds,
      FIXED_DT,
    );
  }
  return Math.hypot(targetX - state.position.x, targetZ - state.position.z) <= radius;
}

export function evaluateDashCheckpoints(
  collision: WorldCollision,
  bounds: Bounds,
  points: readonly { id: string; x: number; z: number }[],
  spawnX = 0,
  spawnZ = 0,
): CheckpointEvaluation[] {
  const probe = createPlayer(collision, spawnX, spawnZ);
  return points.map((point) => {
    const reasons: string[] = [];
    const safe = isCheckpointSafe(collision, bounds, point.x, point.z, probe);
    if (!safe) reasons.push(collision.waterAt(point.x, point.z) ? "water" : "not-standable");
    const start = teleportPlayer(probe, spawnX, spawnZ, collision, bounds);
    const reachable = safe && canReachPoint(collision, bounds, start, point.x, point.z);
    if (safe && !reachable) reasons.push("unreachable-from-spawn");
    return { id: point.id, safe, reachable, reasons };
  });
}

/** SPEC §5.5 capture radius and abandon hold. */
export const DASH_CAPTURE_RADIUS = 3;
export const DASH_ABANDON_HOLD = 1.1;
export const DASH_HISTORY_LIMIT = 20;
export const DASH_HISTORY_KEY = "mcgill.dash.history.v1";

export type DashMode = "regular" | "fun";
export type DashPhase = "idle" | "running" | "finished" | "abandoned";

export interface DashPoint {
  id: string;
  name: string;
  x: number;
  z: number;
}

export interface DashState {
  phase: DashPhase;
  mode: DashMode;
  elapsed: number;
  abandonHold: number;
  captured: readonly string[];
  order: readonly string[];
  lastCaptureId: string | null;
  /** Seconds remaining to show the last capture flash (UI). */
  captureFlash: number;
  resultTime: number | null;
}

export interface DashHistoryEntry {
  mode: DashMode;
  timeSeconds: number;
  completedAt: number;
  order: readonly string[];
}

export function dashPointsFromCheckpoints(
  checkpoints: readonly DashCheckpoint[] = DASH_CHECKPOINTS,
): DashPoint[] {
  return checkpoints.map((c) => {
    const { x, z } = toLocal({ lat: c.lat, lon: c.lon });
    return { id: c.id, name: c.name, x, z };
  });
}

export function createDashState(mode: DashMode = "regular"): DashState {
  return {
    phase: "idle",
    mode,
    elapsed: 0,
    abandonHold: 0,
    captured: [],
    order: [],
    lastCaptureId: null,
    captureFlash: 0,
    resultTime: null,
  };
}

/** H starts a Regular run when idle or after a finished/abandoned banner. */
export function startDash(state: DashState, mode: DashMode = "regular"): DashState {
  if (state.phase === "running") return state;
  return {
    phase: "running",
    mode,
    elapsed: 0,
    abandonHold: 0,
    captured: [],
    order: [],
    lastCaptureId: null,
    captureFlash: 0,
    resultTime: null,
  };
}

export function nearestOpenCheckpoint(
  state: DashState,
  points: readonly DashPoint[],
  x: number,
  z: number,
): { point: DashPoint; distance: number } | null {
  let best: { point: DashPoint; distance: number } | null = null;
  for (const point of points) {
    if (state.captured.includes(point.id)) continue;
    const distance = Math.hypot(point.x - x, point.z - z);
    if (!best || distance < best.distance) best = { point, distance };
  }
  return best;
}

/**
 * Advance a running dash: timer, optional abandon hold, and any-order captures.
 * `holdingAbandon` is true while H is held (SPEC §5.5).
 */
export function stepDash(
  state: DashState,
  points: readonly DashPoint[],
  playerX: number,
  playerZ: number,
  holdingAbandon: boolean,
  dt: number,
): DashState {
  if (state.phase !== "running") {
    const flash = Math.max(0, state.captureFlash - dt);
    return flash === state.captureFlash ? state : { ...state, captureFlash: flash, lastCaptureId: flash > 0 ? state.lastCaptureId : null };
  }

  let next: DashState = {
    ...state,
    elapsed: state.elapsed + dt,
    abandonHold: holdingAbandon ? state.abandonHold + dt : 0,
    captureFlash: Math.max(0, state.captureFlash - dt),
  };
  if (next.abandonHold >= DASH_ABANDON_HOLD) {
    return { ...next, phase: "abandoned", abandonHold: 0, lastCaptureId: null, captureFlash: 0, resultTime: null };
  }

  const captured = [...next.captured];
  const order = [...next.order];
  let lastCaptureId = next.captureFlash > 0 ? next.lastCaptureId : null;
  let captureFlash = next.captureFlash;
  for (const point of points) {
    if (captured.includes(point.id)) continue;
    if (Math.hypot(point.x - playerX, point.z - playerZ) > DASH_CAPTURE_RADIUS) continue;
    captured.push(point.id);
    order.push(point.id);
    lastCaptureId = point.id;
    captureFlash = 0.85;
  }

  next = { ...next, captured, order, lastCaptureId, captureFlash };
  if (captured.length >= points.length) {
    return { ...next, phase: "finished", resultTime: next.elapsed, abandonHold: 0 };
  }
  return next;
}

function isHistoryEntry(entry: unknown): entry is DashHistoryEntry {
  if (!entry || typeof entry !== "object") return false;
  const value = entry as DashHistoryEntry;
  return (
    (value.mode === "regular" || value.mode === "fun") &&
    typeof value.timeSeconds === "number" &&
    typeof value.completedAt === "number" &&
    Array.isArray(value.order)
  );
}

/** Fallback when localStorage is missing (tests / private mode). */
let memoryHistory: DashHistoryEntry[] = [];

export function clearDashHistoryForTests(): void {
  memoryHistory = [];
  try {
    localStorage.removeItem(DASH_HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function loadDashHistory(): DashHistoryEntry[] {
  try {
    const raw = localStorage.getItem(DASH_HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        memoryHistory = parsed.filter(isHistoryEntry).slice(0, DASH_HISTORY_LIMIT * 2);
        return [...memoryHistory];
      }
    }
  } catch {
    // Fall through to memory.
  }
  return [...memoryHistory];
}

/** Persist a finished result; newest first, up to 20 runs per mode (SPEC §5.5). */
export function recordDashResult(entry: DashHistoryEntry, existing = loadDashHistory()): DashHistoryEntry[] {
  const same = [entry, ...existing.filter((e) => e.mode === entry.mode)].slice(0, DASH_HISTORY_LIMIT);
  const other = existing.filter((e) => e.mode !== entry.mode).slice(0, DASH_HISTORY_LIMIT);
  const merged = [...same, ...other];
  memoryHistory = merged;
  try {
    localStorage.setItem(DASH_HISTORY_KEY, JSON.stringify(merged));
  } catch {
    // Session still keeps memoryHistory.
  }
  return merged;
}
