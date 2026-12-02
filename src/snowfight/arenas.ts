/**
 * Online snow fight arenas (FEAT-307.2, .4): where a match is played, how many may play, which arena a new
 * match gets and which team a joiner lands on. Pure data and rules, no DOM, no clock, no Node: the server
 * decides with them and the client draws the same temporary mounds. Positions are in the local metric frame
 * (docs/coordinates.md) on the Lower Field, which is open and nearly flat there (checked in tests with the
 * real collision world).
 */

export type Team = "A" | "B";
export const TEAMS: readonly Team[] = ["A", "B"];

/** Soft cap of a match: 8 in all, 4 on each side. Over it, a join is refused with a clear message. */
export const MATCH_CAP = { total: 8, perTeam: 4 } as const;

export interface Pad { x: number; z: number; yaw: number }

/** A temporary snow mound or wall segment: a vertical cylinder that stops balls. It exists only while a match is live. */
export interface Mound { x: number; z: number; r: number; h: number }

export interface Arena {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Soft boundary: a throw from farther than this from the centre is not accepted. */
  radius: number;
  pads: Record<Team, Pad>;
  mounds: readonly Mound[];
}

const SPAN = 11;

/** Pads face each other across the arena (yaw 0 = north, so a pad on the south side faces yaw 0). */
function arena(id: string, name: string, x: number, z: number): Arena {
  return {
    id, name, x, z, radius: 15,
    pads: {
      A: { x, z: z + SPAN, yaw: 0 },
      B: { x, z: z - SPAN, yaw: Math.PI },
    },
    // A wall of snow mounds (taller than a thrown ball flies, so it is real cover) across the middle with a gap, and a pair of forts in front of each pad.
    mounds: [
      { x: x - 4.5, z, r: 1.4, h: 2 },
      { x: x - 2.2, z, r: 1.3, h: 2 },
      { x: x + 2.2, z, r: 1.3, h: 2 },
      { x: x + 4.5, z, r: 1.4, h: 2 },
      { x: x - 5, z: z + 6, r: 1.6, h: 2.2 },
      { x: x + 5, z: z + 6, r: 1.6, h: 2.2 },
      { x: x - 5, z: z - 6, r: 1.6, h: 2.2 },
      { x: x + 5, z: z - 6, r: 1.6, h: 2.2 },
    ],
  };
}

/** At least three, far enough apart (more than two radii) that fights do not mix. */
export const ARENAS: readonly Arena[] = [
  arena("centre", "Lower Field, centre", 0, 0),
  arena("west", "Lower Field, west lawn", -50, -40),
  arena("north", "Lower Field, north lawn", -10, -50),
  arena("east", "Lower Field, east lawn", 20, -40),
];

export function arenaById(id: string): Arena | undefined {
  return ARENAS.find((a) => a.id === id);
}

export interface TeamCount { A: number; B: number }

export const teamTotal = (c: TeamCount): number => c.A + c.B;

export interface MatchCap { total: number; perTeam: number }

/** Whether this arena can take one more fighter. */
export function hasRoom(count: TeamCount, cap: MatchCap = MATCH_CAP): boolean {
  return teamTotal(count) < cap.total && (count.A < cap.perTeam || count.B < cap.perTeam);
}

/**
 * The arena for a new match (two people who just agreed): an empty one, the first in the list that is empty,
 * so fights spread over the lawns. Null when every arena has a match: the accept is refused.
 */
export function pickArena(load: ReadonlyMap<string, number>, arenas: readonly Arena[] = ARENAS): Arena | null {
  return arenas.find((a) => (load.get(a.id) ?? 0) === 0) ?? null;
}

/**
 * The open match a joiner is sent to when they name none: the one with the most room (fewest fighters), but
 * only a match that has someone in it (a joiner never starts a match alone) and is under the soft cap.
 */
export function pickOpenMatch(counts: ReadonlyMap<string, TeamCount>, cap: MatchCap = MATCH_CAP): string | null {
  let best: { id: string; total: number } | null = null;
  for (const [id, count] of counts) {
    const total = teamTotal(count);
    if (total === 0 || !hasRoom(count, cap)) continue;
    if (!best || total < best.total) best = { id, total };
  }
  return best ? best.id : null;
}

/**
 * The team a joiner lands on: the smaller side; with even sides the one `lastJoined` did not get, so joiners
 * alternate. Null when the match is full (8 in all or the chosen side already has 4).
 */
export function assignTeam(count: TeamCount, lastJoined: Team | null = null, cap: MatchCap = MATCH_CAP): Team | null {
  if (!hasRoom(count, cap)) return null;
  const open = TEAMS.filter((t) => count[t] < cap.perTeam);
  if (open.length === 1) return open[0]!;
  if (count.A !== count.B) return count.A < count.B ? "A" : "B";
  return lastJoined === "A" ? "B" : "A";
}

/** True when a point is inside the arena's soft boundary. */
export function insideArena(a: Arena, x: number, z: number): boolean {
  return Math.hypot(x - a.x, z - a.z) <= a.radius;
}
