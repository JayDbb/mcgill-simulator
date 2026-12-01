/**
 * Stone cheek walls beside the longer outdoor stairs of the central campus (FEAT-102.7).
 *
 * Which stairs there are, and where, comes from OSM `highway=steps` ways. The treads are the
 * ground layer's, and the player walks on them. The walls, their size and their
 * snow caps are our own design, not a copy of any one stair: open photographs show stone and
 * iron guards beside campus stairs, but none maps which stair has which. A stretch is left
 * open wherever another mapped way, a building or another landmark needs the ground.
 */
import { closestOnSegment, pointInRingsBounded } from "../../core/geometry2d.ts";
import { KIND } from "../facades/geometry.ts";
import { ribbonOf, ribbonsOf } from "../layers/ground/ways.ts";
import { ccw, MIN_BARRIER, type Kit, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { PALETTE } from "../tokens.ts";

/** Flights over 12 m beside the Arts Building and Leacock with room for walls. The rest keep treads alone. */
export const MAJOR_STAIRS = ["way/1218387348", "way/143876303"] as const;
export const CHEEK = { width: 0.58, gap: 0.12, piece: 1.3 } as const;

const STONE: Paint = { surface: "greystone", color: "#d9d4c8" };
const CAP: Paint = { surface: "smooth", color: PALETTE.snowLight, kind: KIND.bare };

type Ribbons = ReturnType<typeof ribbonsOf>;
type Box = readonly [number, number, number, number];

const boxOf = (rings: readonly ArrayLike<number>[]): Box => {
  let [minX, minZ, maxX, maxZ] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const ring of rings) {
    for (let i = 0; i + 1 < ring.length; i += 2) {
      minX = Math.min(minX, ring[i]!);
      maxX = Math.max(maxX, ring[i]!);
      minZ = Math.min(minZ, ring[i + 1]!);
      maxZ = Math.max(maxZ, ring[i + 1]!);
    }
  }
  return [minX, minZ, maxX, maxZ];
};
const meets = (a: Box, b: Box, margin: number): boolean =>
  a[0] - margin <= b[2] && a[2] + margin >= b[0] && a[1] - margin <= b[3] && a[3] + margin >= b[1];

/** What could block a flight's walls: only things whose boxes reach the flight's own box plus this. */
const REACH = 4;

/** Whether any point of a piece of wall would stand where someone else needs the ground. */
function taken(blockers: readonly (readonly ArrayLike<number>[])[], near: Ribbons, points: readonly P2[]): boolean {
  // Nothing solid may be so close that the player could be wedged in the gap.
  const wedged = points.some(([x, z]) =>
    [[x, z], [x + 0.9, z], [x - 0.9, z], [x, z + 0.9], [x, z - 0.9]].some(([px, pz]) =>
      blockers.some((rings) => pointInRingsBounded(px!, pz!, rings))));
  return wedged || points.some(([x, z]) =>
    near.some((ribbon) => {
      const p = ribbon.points;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const c = closestOnSegment(x, z, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!);
        if (Math.hypot(x - c.x, z - c.z) < ribbon.halfWidth + 0.55) return true;
      }
      return false;
    }));
}

function cheeks(kit: Kit, id: string, ribbons: ReturnType<typeof ribbonsOf>): void {
  const way = kit.world.ways.find((candidate) => candidate.id === id);
  if (!way) return;
  const p = way.points;
  const half = ribbonOf(way).halfWidth;
  // Pieces give way to what stood before this flight, not to their own neighbours.
  const earlier = kit.solids.length;
  const flight = boxOf([p]);
  // Built once for the flight: the few buildings, solids and ways near enough to matter.
  const blockers = [...kit.world.buildings.map((b) => b.rings), ...kit.solids.slice(0, earlier).map((s) => s.rings)]
    .filter((rings) => meets(boxOf(rings), flight, half + REACH));
  const neighbours = ribbons.filter((ribbon) =>
    ribbon.id !== id && meets(boxOf([ribbon.points]), flight, half + REACH + ribbon.halfWidth + 0.55));
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ax, az, bx, bz] = [p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 0.5) continue;
    const [tx, tz] = [(bx - ax) / length, (bz - az) / length];
    const count = Math.max(1, Math.round(length / CHEEK.piece));
    for (let k = 0; k < count; k++) {
      for (const side of [-1, 1]) {
        const near = side * (half + CHEEK.gap);
        const far = side * (half + CHEEK.gap + CHEEK.width);
        const at = (t: number, across: number): P2 => [ax + tx * t - tz * across, az + tz * t + tx * across];
        const [t0, t1] = [(length * k) / count, (length * (k + 1)) / count];
        const piece = ccw([at(t0, near), at(t1, near), at(t1, far), at(t0, far)]);
        const probes = [0, 0.25, 0.5, 0.75, 1].flatMap((f) =>
          [near, (near + far) / 2, far].map((across) => at(t0 + (t1 - t0) * f, across)));
        if (taken(blockers, neighbours, probes)) continue;
        // Level on top and high enough above its uphill end that nobody walks into it.
        const top = kit.highestGround(piece) + MIN_BARRIER;
        kit.prism(piece, "ground", top, STONE, CAP);
        kit.solid(piece, "ground", top);
      }
    }
  }
}

/** One landmark for each flight, so that each is checked on its own. */
export const stairWalls: readonly Landmark[] = MAJOR_STAIRS.map((id) => ({
  name: `stairs-${id.slice(4)}`,
  replaces: [],
  build(kit) {
    const way = kit.world.ways.find((candidate) => candidate.id === id);
    if (!way) return;
    kit.frame(`stairs-${id.slice(4)}`);
    const end = way.points.length - 2;
    kit.datum = Math.min(kit.ground([way.points[0]!, way.points[1]!]), kit.ground([way.points[end]!, way.points[end + 1]!]));
    cheeks(kit, id, ribbonsOf(kit.world));
  },
}));
