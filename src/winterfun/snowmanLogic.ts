/**
 * Snowmen as plain data (FEAT-225): roll a ball, stack up to three, add things from a short palette.
 * No DOM and no three.js, so the rules are unit tested. Lengths are metres.
 */
export const ACCESSORIES = ["carrot", "scarf", "buttons", "hat"] as const;
export type Accessory = (typeof ACCESSORIES)[number];

export const MAX_BALLS = 3;
/** Up to twelve, kept in this browser; the oldest goes when another is built. Older saves (five or fewer) still load. */
export const MAX_SNOWMEN = 12;
/** Radius limits of a rolled ball, and how fast it grows per metre walked. */
export const ROLL = { start: 0.2, max: 0.7, perMetre: 0.06, minFirst: 0.36, minLater: 0.2, shrink: 0.8 } as const;
/** A ball set down this close to an unfinished snowman joins it. */
export const SITE_RADIUS = 6;
/** How far from the player a new snowman is placed, beyond its own radius. */
export const SITE_GAP = 0.9;

export interface Snowman {
  id: number;
  x: number;
  y: number;
  z: number;
  /** Which way it faces, radians about the vertical axis; local +z is forward. */
  yaw: number;
  /** Radii, bottom first. */
  balls: number[];
  accessories: Accessory[];
}

export function newSnowman(id: number, x: number, y: number, z: number, yaw: number): Snowman {
  return { id, x, y, z, yaw, balls: [], accessories: [] };
}

/** A ball grows as it is rolled along the snow. */
export function rollGrowth(radius: number, metres: number): number {
  return Math.min(ROLL.max, radius + Math.max(0, metres) * ROLL.perMetre);
}

/** The biggest radius the next ball may have: each is smaller than the one below. */
export function ballLimit(snowman: Snowman): number {
  const last = snowman.balls[snowman.balls.length - 1];
  return last === undefined ? ROLL.max : Math.max(ROLL.minLater, last * ROLL.shrink);
}

/** The radius a rolled ball ends up with when it is set down on this snowman. */
export function settledRadius(snowman: Snowman, rolled: number): number {
  const floor = snowman.balls.length === 0 ? ROLL.minFirst : ROLL.minLater;
  return Math.max(floor, Math.min(rolled, ballLimit(snowman)));
}

/** Sets a rolled ball on top; null when the snowman already has three. */
export function stackBall(snowman: Snowman, rolled: number): Snowman | null {
  if (snowman.balls.length >= MAX_BALLS) return null;
  return { ...snowman, balls: [...snowman.balls, settledRadius(snowman, rolled)] };
}

/** Things can go on once there is a head over a body. */
export function canDress(snowman: Snowman): boolean {
  return snowman.balls.length >= 2;
}

/**
 * The next thing from the palette, in order; once everything is on, the next call takes it all off.
 * Returns the snowman and what changed (null item = cleared); null when it has no head yet.
 */
export function dressNext(snowman: Snowman): { snowman: Snowman; added: Accessory | null } | null {
  if (!canDress(snowman)) return null;
  const missing = ACCESSORIES.find((item) => !snowman.accessories.includes(item));
  if (!missing) return { snowman: { ...snowman, accessories: [] }, added: null };
  return { snowman: { ...snowman, accessories: [...snowman.accessories, missing] }, added: missing };
}

export interface Sphere {
  /** Height of the centre above the snow. */
  y: number;
  r: number;
}

/** The balls bottom to top, each sunk a little into the one below. */
export function ballSpheres(snowman: Snowman): Sphere[] {
  const out: Sphere[] = [];
  let y = 0;
  snowman.balls.forEach((r, i) => {
    const below = out[i - 1];
    y = below ? below.y + 0.82 * (below.r + r) : r * 0.92;
    out.push({ y, r });
  });
  return out;
}

export interface Placed {
  kind: Accessory;
  /** Centre height of the ball it sits on, and that ball's radius. */
  y: number;
  r: number;
}

/** Where each accessory goes: carrot, scarf and hat on the head; buttons on the ball under it. */
export function accessoryPlacements(snowman: Snowman): Placed[] {
  const spheres = ballSpheres(snowman);
  if (spheres.length < 2) return [];
  const head = spheres[spheres.length - 1]!;
  const body = spheres[spheres.length - 2]!;
  return snowman.accessories.map((kind) => {
    const on = kind === "buttons" ? body : head;
    return { kind, y: on.y, r: on.r };
  });
}

/** Total height, for a camera or a test. */
export function snowmanHeight(snowman: Snowman): number {
  const top = ballSpheres(snowman).pop();
  return top ? top.y + top.r : 0;
}

export function nearestSnowman(list: readonly Snowman[], x: number, z: number, within: number, accept: (s: Snowman) => boolean = () => true): Snowman | null {
  let best: Snowman | null = null;
  let bestDistance = within;
  for (const snowman of list) {
    if (!accept(snowman)) continue;
    const distance = Math.hypot(snowman.x - x, snowman.z - z);
    if (distance <= bestDistance) {
      best = snowman;
      bestDistance = distance;
    }
  }
  return best;
}

/** Adds or replaces (by id), dropping the oldest when over the cap. Ids grow, so the lowest is the oldest. */
export function withSnowman(list: readonly Snowman[], snowman: Snowman): Snowman[] {
  const next = list.some((s) => s.id === snowman.id) ? list.map((s) => (s.id === snowman.id ? snowman : s)) : [...list, snowman];
  return next.length > MAX_SNOWMEN ? [...next].sort((a, b) => a.id - b.id).slice(next.length - MAX_SNOWMEN) : next;
}

export function nextId(list: readonly Snowman[]): number {
  return list.reduce((top, s) => Math.max(top, s.id), 0) + 1;
}

/** How much of the snowman is left: 1 in winter, easing to 0 over `seconds` when it is not, and back. */
export function meltStep(factor: number, winter: boolean, dt: number, reducedMotion: boolean, seconds = 3): number {
  if (reducedMotion) return winter ? 1 : 0;
  const delta = dt / seconds;
  return winter ? Math.min(1, factor + delta * 3) : Math.max(0, factor - delta);
}

// Persistence ---------------------------------------------------------------------------------------------------

export const SNOWMEN_SCHEMA = 1;

export function serializeSnowmen(list: readonly Snowman[]): string {
  return JSON.stringify({ v: SNOWMEN_SCHEMA, snowmen: list });
}

const finite = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

/** Snowmen from stored text; anything corrupt, of another shape or of another version is dropped, never thrown. */
export function parseSnowmen(raw: string | null): Snowman[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null || Array.isArray(data)) return [];
    const record = data as { v?: unknown; snowmen?: unknown };
    if (record.v !== SNOWMEN_SCHEMA || !Array.isArray(record.snowmen)) return [];
    const out: Snowman[] = [];
    const seen = new Set<number>();
    for (const item of record.snowmen) {
      if (typeof item !== "object" || item === null) continue;
      const s = item as Record<string, unknown>;
      if (!finite(s.id, 1, 1e9) || !finite(s.x, -1e5, 1e5) || !finite(s.y, -1e4, 1e4) || !finite(s.z, -1e5, 1e5) || !finite(s.yaw, -100, 100)) continue;
      if (seen.has(s.id)) continue;
      if (!Array.isArray(s.balls) || s.balls.length === 0 || s.balls.length > MAX_BALLS) continue;
      if (!s.balls.every((r) => finite(r, 0.1, ROLL.max))) continue;
      const accessories = Array.isArray(s.accessories)
        ? ACCESSORIES.filter((item) => (s.accessories as unknown[]).includes(item))
        : [];
      const balls = s.balls as number[];
      seen.add(s.id);
      out.push({ id: s.id, x: s.x, y: s.y, z: s.z, yaw: s.yaw, balls, accessories: balls.length >= 2 ? accessories : [] });
    }
    return out.sort((a, b) => a.id - b.id).slice(-MAX_SNOWMEN);
  } catch {
    return [];
  }
}
