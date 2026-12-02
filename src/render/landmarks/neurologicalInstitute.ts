/**
 * Montreal Neurological Institute and Hospital (3801 University Street, 1934), modelled by hand as
 * a grey-stone institutional block: tall narrow windows over five-and-a-half-metre bays, a stone string course
 * over the ground storey, a projecting cornice and a courtyard. No lettering, signage or logo.
 *
 * VERIFIED: the OSM multipolygon relation/15982217 as the pack has it: a main wing (outer ring, 49
 * corners), a courtyard inside it (the inner ring, 29 corners, walled and windowed on its inside, with
 * the lid and the collision solid cut round it), and two further wings (outer rings, 17 and 13
 * corners) that touch the main wing; no window is drawn where two wings meet. Pack height 30 m.
 * The stone cladding and the 1934 date are public record.
 * APPROXIMATE (no photograph): the grey-stone colour, the seven-storey count, the window rhythm, the
 * central tower (its spot is the roomiest on the main wing, its height and cap are guesses) and the low
 * copper pitch of the two small wings. The main wing's own copper roofs are NOT modelled: it keeps a flat
 * lid with a cornice behind the tower.
 */
import * as THREE from "three";
import { KIND } from "../facades/geometry.ts";
import { ccw, type At, type Kit, type P2, type Paint } from "./kit.ts";
import { cornice, inside, windowGrid } from "./campusBlock.ts";
import { eachWall, opening, spire } from "./stonework.ts";
import type { Landmark } from "./landmark.ts";
import { stone } from "./weather.ts";

export const NEURO_HEIGHT = { base: 4.5, storey: 3.9, roof: 30 } as const;

const ID = "relation/15982217";
const WALL: Paint = stone("greystone", "#a8a49a", 0.8);
const TRIM: Paint = stone("smooth", "#cbc6ba", 0.5);
const DECK: Paint = { surface: "flat", color: "#6d6b69" };
/** Verdigris copper of the pitched roofs and the tower cap (bare kind: it never takes snow). */
const COPPER: Paint = { surface: "smooth", color: "#6a9a86", kind: KIND.bare };
const LOUVRE = "#3a4a46";

/** Distance from a point to the nearest edge of a ring. */
function distanceTo(ring: readonly P2[], [s, d]: P2): number {
  let best = Infinity;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const [vx, vz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((s - a[0]) * vx + (d - a[1]) * vz) / (vx * vx + vz * vz || 1)));
    best = Math.min(best, Math.hypot(s - (a[0] + vx * t), d - (a[1] + vz * t)));
  });
  return best;
}

/**
 * The spot on the main wing's roof that is furthest from every wall (and from the courtyard), with the
 * direction of its longest wall: where the central tower stands. Null when no spot has 4.5 m of room.
 */
function towerSite(main: readonly P2[], court: readonly P2[]): { at: P2; half: number; along: P2 } | null {
  const xs = main.map((p) => p[0]);
  const zs = main.map((p) => p[1]);
  let best: { at: P2; room: number } | null = null;
  for (let s = Math.min(...xs); s <= Math.max(...xs); s += 1.5) {
    for (let d = Math.min(...zs); d <= Math.max(...zs); d += 1.5) {
      if (!inside(main, [s, d]) || inside(court, [s, d])) continue;
      const room = Math.min(distanceTo(main, [s, d]), distanceTo(court, [s, d]));
      if (!best || room > best.room) best = { at: [s, d], room };
    }
  }
  if (!best || best.room < 4.5) return null;
  let along: P2 = [1, 0];
  let longest = 0;
  eachWall(main, (wall) => {
    if (wall.length > longest) {
      longest = wall.length;
      along = wall.along;
    }
  });
  return { at: best.at, half: Math.min(5, best.room - 1.2), along };
}

export const neurologicalInstitute: Landmark = {
  name: "neurological-institute",
  replaces: [ID],
  build(kit: Kit) {
    kit.frame("neurological-institute");
    const building = kit.world.buildings.find((b) => b.id === ID);
    if (!building || building.rings.length < 4) return;
    const main = kit.outline(building, 0);
    const wings = [kit.outline(building, 2), kit.outline(building, 3)];
    // The courtyard keeps the pack's winding (clockwise): its walls then face into the courtyard.
    const ring = building.rings[1]!;
    const court: P2[] = Array.from({ length: ring.length / 2 }, (_, i) => kit.toFrame([ring[i * 2]!, ring[i * 2 + 1]!]));
    kit.datum = kit.ground([
      main.reduce((n, p) => n + p[0], 0) / main.length,
      main.reduce((n, p) => n + p[1], 0) / main.length,
    ]);
    const { base, storey, roof } = NEURO_HEIGHT;

    // Main wing: outer walls, a lid with the courtyard cut out, and the courtyard's walls and floor level.
    kit.walls(main, "ground", roof, WALL);
    const points = [...main, ...court];
    const split = THREE.ShapeUtils.triangulateShape(
      main.map(([s, d]) => new THREE.Vector2(s, d)), [court.map(([s, d]) => new THREE.Vector2(s, d))]);
    const top = (i: number): At => [points[i]![0], roof, points[i]![1]];
    for (const [a, b, c] of split) kit.triangle([top(a!), top(b!), top(c!)], [0, 1, 0], DECK);
    const low = kit.footing(court);
    eachWall(court, (wall, i) => {
      const a = court[i]!;
      const b = court[(i + 1) % court.length]!;
      kit.quad([[a[0], low, a[1]], [b[0], low, b[1]], [b[0], roof, b[1]], [a[0], roof, a[1]]], [wall.out[0], 0, wall.out[1]], WALL);
    });
    const world = (poly: readonly P2[]): Float32Array => Float32Array.from(poly.flatMap((p) => kit.toWorld(p)));
    kit.solids.push({
      rings: [world(main), world(court)], base: kit.datum + kit.footing(main), top: kit.datum + roof, landable: true,
    });
    // The two small wings carry a low pitched copper roof (a fan of facets to the middle) instead of a flat lid.
    for (const wing of wings) {
      kit.prism(wing, "ground", roof, WALL, null);
      kit.solid(wing, "ground", roof);
      const mid: P2 = [wing.reduce((n, p) => n + p[0], 0) / wing.length, wing.reduce((n, p) => n + p[1], 0) / wing.length];
      spire(kit, wing, roof, roof + Math.max(2.2, Math.min(4.5, distanceTo(wing, mid) * 0.55)), COPPER);
    }
    // The central tower: a stone shaft with louvred openings, a stone cornice stage and a copper pyramid.
    const site = towerSite(main, court);
    if (site) {
      const { at, half, along } = site;
      const across: P2 = [-along[1], along[0]];
      const square = (h: number): P2[] => ccw([[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, y]) =>
        [at[0] + along[0] * x! + across[0] * y!, at[1] + along[1] * x! + across[1] * y!] as P2));
      const shaft = 13;
      kit.prism(square(half), roof, roof + shaft, WALL, null, null);
      eachWall(square(half), (wall) => {
        opening(kit, wall, wall.length / 2, roof + 3.2, roof + 8.4, 1.5, { lit: 0.3, frame: LOUVRE });
      });
      kit.prism(square(half + 0.4), roof + shaft, roof + shaft + 1.1, TRIM, null, null);
      spire(kit, square(half + 0.4), roof + shaft + 1.1, roof + shaft + 1.1 + half * 2.2, COPPER);
    }

    const others = (self: readonly P2[]): P2[][] => [main, ...wings].filter((r) => r !== self);
    const grid = (poly: readonly P2[], shared: readonly (readonly P2[])[]): void => {
      windowGrid(kit, poly, {
        height: roof, base, storey, bay: 5.6, fill: 0.45, paneHeight: 2.0, sill: 0.9, frame: "#35383b", lit: 0.4,
        minWall: 3.5, groundPane: { fill: 0.5, sill: 0.4, head: base - 0.5 },
        skip: (wall, u) => {
          const at: P2 = [wall.origin[0] + wall.along[0] * u, wall.origin[1] + wall.along[1] * u];
          return shared.some((r) => distanceTo(r, at) < 1.2);
        },
      });
      eachWall(poly, (wall) => {
        if (wall.length < 3.5) return;
        kit.panel(wall, 0.05, wall.length - 0.05, base - 0.15, base + 0.25, 0.12, TRIM);
      });
      cornice(kit, poly, roof, TRIM, 0.45, 3.5);
    };
    grid(main, others(main));
    wings.forEach((wing) => grid(wing, others(wing)));
    grid(court, []);
  },
};
