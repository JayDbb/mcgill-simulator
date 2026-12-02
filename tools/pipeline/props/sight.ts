/**
 * Sight windows: a clear fan in front of each hand-built landmark's main face, kept free of trees and lamps
 * so the face reads from the street (landmark review 6: street trees hid half of the Anatomy and McCall MacBain faces).
 *
 * The main face is derived, not guessed per building: of the long edges of the footprint the landmark replaces,
 * the longest one whose outer side lies within reach of a drawn road or path (the side people meet it from, and the
 * side an entrance and forecourt are built on). `data/props-placement.json` can name a
 * entrance by hand for landmarks whose door is known from their own constants (the heuristic window stays as well).
 */
import { pointInRings } from "../../../src/core/geometry2d.ts";
import type { Building, WorldData } from "../../../src/world/types.ts";
import { LANDMARKS } from "../../../src/render/landmarks/registry.ts";
import type { Site } from "./rules.ts";

/** A window: the face's middle, its outward unit normal, and half of its (capped) length. */
export interface SightWindow {
  name: string;
  x: number;
  z: number;
  nx: number;
  nz: number;
  half: number;
  /** How far out from the face the fan reaches. */
  depth: number;
}

/** How far out from the face the fan reaches, in metres. */
export const SIGHT_DEPTH = 10;
/** The deepest a named door may ask for: trees across a road stay put, the fan never reaches the far pavement. */
export const SIGHT_DEPTH_MAX = 14;
/** Half the opening angle of the flare past each end of the face. */
export const SIGHT_SPREAD = (25 * Math.PI) / 180;
/** Faces shorter than this are corners and returns, not fronts. */
const MIN_FACE = 10;
/** The nearest road or path must be this close to the outer side for a face to count. */
const MAX_WAY_GAP = 18;
/** A very long face keeps a window this wide at its middle, so the rest of its frontage can keep its trees. */
const MAX_HALF = 22;

export interface FaceOverride {
  name: string;
  x: number;
  z: number;
  /** Compass-free heading of the outward normal: radians, atan2(nx, -nz) like prop headings (0 faces north). */
  heading: number;
  length: number;
  /** Deeper than SIGHT_DEPTH when the door opens onto a lawn or a plaza with no road in between; at most SIGHT_DEPTH_MAX. */
  depth?: number;
}

function mainFace(building: Building, site: Site): { x: number; z: number; nx: number; nz: number; length: number } | null {
  let best: { x: number; z: number; nx: number; nz: number; length: number } | null = null;
  for (const ring of building.rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [ax, az, bx, bz] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < MIN_FACE) continue;
      const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
      let nx = (bz - az) / length;
      let nz = -(bx - ax) / length;
      if (pointInRings(mx + nx * 0.3, mz + nz * 0.3, building.rings)) { nx = -nx; nz = -nz; }
      const [px, pz] = [mx + nx * 3, mz + nz * 3];
      const gap = Math.min(site.edgeDistance(px, pz, "road"), site.edgeDistance(px, pz, "path"));
      if (gap > MAX_WAY_GAP) continue;
      if (!best || length > best.length) best = { x: mx, z: mz, nx, nz, length };
    }
  }
  return best;
}

export function sightWindows(world: WorldData, site: Site, overrides: readonly FaceOverride[]): SightWindow[] {
  const byId = new Map(world.buildings.map((b) => [b.id, b]));
  // Entrances named by hand come first: the plane and middle of the door, from the landmark's own constants.
  const windows: SightWindow[] = overrides.map((o) => ({
    name: o.name, x: o.x, z: o.z, nx: Math.sin(o.heading), nz: -Math.cos(o.heading), half: Math.min(MAX_HALF, o.length / 2),
    depth: Math.min(SIGHT_DEPTH_MAX, o.depth ?? SIGHT_DEPTH),
  }));
  for (const landmark of LANDMARKS) {
    const buildings = landmark.replaces.map((id) => byId.get(id)).filter((b): b is Building => !!b);
    if (!buildings.length || buildings.length !== landmark.replaces.length) continue;
    // The largest replaced footprint is the main block.
    const area = (b: Building): number => {
      let sum = 0;
      for (const ring of b.rings) {
        const n = ring.length / 2;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          sum += ring[i * 2]! * ring[j * 2 + 1]! - ring[j * 2]! * ring[i * 2 + 1]!;
        }
      }
      return Math.abs(sum);
    };
    const main = buildings.reduce((a, b) => (area(b) > area(a) ? b : a));
    const face = mainFace(main, site);
    if (face) windows.push({ name: landmark.name, ...face, half: Math.min(MAX_HALF, face.length / 2), depth: SIGHT_DEPTH });
  }
  return windows;
}

/** True when a tall prop at (x, z) would stand in front of a landmark's main face. */
export function inSightWindow(windows: readonly SightWindow[], x: number, z: number): boolean {
  for (const w of windows) {
    const dx = x - w.x;
    const dz = z - w.z;
    const out = dx * w.nx + dz * w.nz;
    if (out <= 0 || out > w.depth) continue;
    const across = Math.abs(dx * -w.nz + dz * w.nx);
    if (across <= w.half + out * Math.tan(SIGHT_SPREAD)) return true;
  }
  return false;
}
