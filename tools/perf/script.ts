/**
 * PERF-101.4: the ten-minute scripted session as data. Every step has a time in seconds from the start,
 * so two runs do the same thing at the same moments. The driver in tools/perf-route.ts plays the steps
 * with real keyboard input; only a teleport (`place`, the map's own) puts the player at the start of a
 * stretch, and the avatar then walks it with held keys.
 */
import { SLED_SPOTS } from "../../src/activities/spots.ts";
import { PLAY_SPAWN } from "../../src/ui/spawn.ts";

export type Step =
  | { at: number; kind: "place"; x: number; z: number; yaw: number }
  | { at: number; kind: "down" | "up" | "tap"; key: string }
  | { at: number; kind: "select"; id: string; value: string }
  | { at: number; kind: "click"; selector: string }
  | { at: number; kind: "quality"; value: string }
  | { at: number; kind: "loseContext" | "restoreContext" }
  | { at: number; kind: "mark"; label: string };

type DistributiveOmit<T, K extends string> = T extends unknown ? Omit<T, K> : never;

export const DURATION_S = 600;
export const WINDOW_S = 30;
export const WALK_SPEED = 3.2;
export const SPRINT_SPEED = 7;

export interface Run {
  x: number;
  z: number;
  yaw: number;
  length: number;
}

/**
 * The route cut into stretches that run straight on (heading changes of less than `maxTurn` radians
 * are kept in one), each at least `minLength` metres, so that a held W follows the way until the next
 * teleport. Shorter stretches are merged into the one before them.
 */
export function straightRuns(route: readonly (readonly [number, number])[], minLength = 20, maxTurn = 0.26): Run[] {
  const runs: Run[] = [];
  let start = 0;
  let heading = 0;
  const bearing = (a: readonly number[], b: readonly number[]): number => Math.atan2(b[0]! - a[0]!, -(b[1]! - a[1]!));
  const close = (end: number): void => {
    const [a, b] = [route[start]!, route[end]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length >= minLength) runs.push({ x: a[0], z: a[1], yaw: bearing(a, b), length });
    else if (runs.length) runs[runs.length - 1]!.length += length;
    start = end;
  };
  for (let i = 1; i < route.length; i++) {
    if (Math.hypot(route[i]![0] - route[i - 1]![0], route[i]![1] - route[i - 1]![1]) < 1e-6) continue;
    const next = bearing(route[i - 1]!, route[i]!);
    if (i === start + 1) heading = next;
    let turn = Math.abs(next - heading);
    if (turn > Math.PI) turn = 2 * Math.PI - turn;
    if (turn > maxTurn) {
      close(i - 1);
      heading = next;
    }
  }
  close(route.length - 1);
  return runs;
}

/** Steps that walk stretches of the route for `seconds`, starting at stretch `from`. Returns where it ended. */
function follow(
  steps: Step[], runs: readonly Run[], from: number, begin: number, seconds: number, speed: number, jumpEvery: number,
): number {
  let at = begin;
  let next = from;
  let nextJump = begin + jumpEvery;
  while (at < begin + seconds - 0.5) {
    const run = runs[next % runs.length]!;
    next++;
    const duration = Math.min(run.length / speed, begin + seconds - at);
    steps.push({ at, kind: "place", x: run.x, z: run.z, yaw: run.yaw });
    for (; nextJump < at + duration; nextJump += jumpEvery) steps.push({ at: nextJump, kind: "tap", key: "Space" });
    at += duration;
  }
  return next;
}

/** The whole session. `runs` are the stretches of the fixed route over mapped ways. */
export function buildScript(runs: readonly Run[]): Step[] {
  const steps: Step[] = [{ at: 0, kind: "mark", label: "start: winter, snow, dusk, High" }];
  const at = (t: number, step: DistributiveOmit<Step, "at">): void => void steps.push({ at: t, ...step } as Step);

  // 0-60 s walking, a jump every 10 s.
  steps.push({ at: 0.5, kind: "down", key: "KeyW" });
  let cursor = follow(steps, runs, 0, 1, 59, WALK_SPEED, 10);
  steps.push({ at: 60, kind: "mark", label: "sprint" });
  // 60-120 s sprinting, a jump every 5 s.
  steps.push({ at: 60, kind: "down", key: "ShiftLeft" });
  cursor = follow(steps, runs, cursor, 60, 60, SPRINT_SPEED, 5);
  steps.push({ at: 120, kind: "up", key: "ShiftLeft" });

  // 120-240 s walking through weather and season changes.
  at(120, { kind: "select", id: "hud-weather", value: "rain" });
  at(150, { kind: "select", id: "hud-time", value: "day" });
  at(180, { kind: "select", id: "hud-season", value: "summer" });
  at(180, { kind: "select", id: "hud-weather", value: "clear" });
  at(210, { kind: "select", id: "hud-season", value: "autumn" });
  at(210, { kind: "select", id: "hud-weather", value: "overcast" });
  cursor = follow(steps, runs, cursor, 120, 120, WALK_SPEED, 10);
  steps.push({ at: 240, kind: "up", key: "KeyW" });

  // 240-330 s: three 30-second bike legs by the Roddick Gates, weaving. Dismount, teleport, call, mount.
  at(240, { kind: "mark", label: "bike" });
  for (let leg = 0; leg < 3; leg++) {
    const t = 240 + leg * 30;
    if (leg) {
      at(t, { kind: "up", key: "KeyW" });
      at(t + 0.3, { kind: "tap", key: "KeyE" });
    }
    at(t + 0.8, { kind: "place", x: PLAY_SPAWN.x + leg * 3, z: PLAY_SPAWN.z + 8, yaw: PLAY_SPAWN.facing });
    at(t + 1.5, { kind: "tap", key: "KeyB" });
    at(t + 3.5, { kind: "tap", key: "KeyE" });
    at(t + 4.5, { kind: "down", key: "KeyW" });
    at(t + 12, { kind: "tap", key: "KeyG" });
    at(t + 15, { kind: "down", key: "KeyA" });
    at(t + 16, { kind: "up", key: "KeyA" });
    at(t + 22, { kind: "down", key: "KeyD" });
    at(t + 23, { kind: "up", key: "KeyD" });
    at(t + 25, { kind: "tap", key: "Space" });
  }
  at(270, { kind: "select", id: "hud-weather", value: "rain" });
  at(320, { kind: "up", key: "KeyW" });
  at(320.3, { kind: "tap", key: "KeyE" });

  // 330-390 s: winter and snow again, and three sled runs (one per spot, 20 s each).
  at(330, { kind: "mark", label: "sled" });
  at(330, { kind: "select", id: "hud-season", value: "winter" });
  at(330, { kind: "select", id: "hud-weather", value: "snow" });
  at(330, { kind: "select", id: "hud-time", value: "dusk" });
  for (const [i, spot] of SLED_SPOTS.entries()) {
    const t = 331 + i * 20;
    at(t, { kind: "place", x: spot.x - Math.sin(spot.yaw) * 1.5, z: spot.z + Math.cos(spot.yaw) * 1.5, yaw: spot.yaw });
    at(t + 1, { kind: "tap", key: "KeyL" });
    at(t + 2, { kind: "down", key: "KeyW" });
    at(t + 3.2, { kind: "up", key: "KeyW" });
    at(t + 18, { kind: "tap", key: "KeyL" });
  }

  // 390-450 s: photo mode opened and closed twice, the camera moved with the keys, the light changed.
  at(391, { kind: "mark", label: "photo" });
  at(391, { kind: "tap", key: "KeyY" });
  at(393, { kind: "down", key: "KeyW" });
  at(399, { kind: "up", key: "KeyW" });
  at(405, { kind: "click", selector: "#photo-close" });
  at(420, { kind: "tap", key: "KeyY" });
  at(435, { kind: "click", selector: "#photo-close" });
  at(437, { kind: "select", id: "hud-time", value: "night" });
  at(444, { kind: "select", id: "hud-time", value: "day" });

  // 450 s: the quality profile changes (High to Medium) from the settings sheet.
  at(450, { kind: "mark", label: "quality medium" });
  at(450.5, { kind: "quality", value: "medium" });
  at(452, { kind: "down", key: "KeyW" });
  cursor = follow(steps, runs, cursor, 453, 27, WALK_SPEED, 10);

  // 480 s: the context is lost and, five seconds later, restored.
  at(480, { kind: "mark", label: "context loss" });
  at(480, { kind: "loseContext" });
  at(485, { kind: "restoreContext" });

  // 490-600 s: sprinting, then the second round of the weather and season changes of 120-240 s. Whatever
  // those built the first time is built; growth in this round is not one-time work.
  at(490, { kind: "mark", label: "walk and sprint after restore; second round of weather and seasons" });
  at(490, { kind: "down", key: "ShiftLeft" });
  cursor = follow(steps, runs, cursor, 490, 30, SPRINT_SPEED, 6);
  at(520, { kind: "up", key: "ShiftLeft" });
  at(500, { kind: "select", id: "hud-weather", value: "rain" });
  at(510, { kind: "select", id: "hud-season", value: "summer" });
  at(510, { kind: "select", id: "hud-weather", value: "clear" });
  at(530, { kind: "select", id: "hud-season", value: "autumn" });
  at(530, { kind: "select", id: "hud-weather", value: "overcast" });
  at(550, { kind: "select", id: "hud-season", value: "winter" });
  at(550, { kind: "select", id: "hud-weather", value: "snow" });
  at(570, { kind: "select", id: "hud-time", value: "dusk" });
  follow(steps, runs, cursor, 520, 79, WALK_SPEED, 10);
  at(599, { kind: "up", key: "KeyW" });

  return steps.sort((a, b) => a.at - b.at);
}
