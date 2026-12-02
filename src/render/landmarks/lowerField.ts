/**
 * Lower Field open grounds (FEAT-215.5): a low stone curb on the mapped lawn edge, a thin
 * hedge toward Sherbrooke, and worn earth patches in the busy centre of the lawn.
 *
 * The lawn outline is OSM way/19912775. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show a broad sloping green with a paved edge
 * and bare patches where people gather; no logos or lettering are drawn.
 */
import { KIND } from "../facades/geometry.ts";
import { LEAF_KIND, leafPaint } from "../facades/season.ts";
import { ccw, edgeWall, ngon, onWall, type Kit, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { stone } from "./weather.ts";

/** Simplified CCW outline of Lower Field (way/19912775), enough to read the lawn edge. */
const LAWN: readonly P2[] = [
  [-133, -42],
  [-120, -72],
  [-90, -86],
  [-70, -91],
  [37, -16],
  [46, 4],
  [16, 48],
  [-23, 105],
  [-35, 97],
  [-58, 15],
  [-132, -36],
];

const CURB: Paint = stone("smooth", "#c4beb2");
/** A clipped evergreen hedge: it darkens and takes a snow dusting in winter, but keeps its leaves. */
const HEDGE: Paint = leafPaint("#3a5c34", LEAF_KIND.evergreen);
const DIRT: Paint = { surface: "flat", color: "#7a6a52", kind: KIND.bare };
const DIRT_DARK: Paint = { surface: "flat", color: "#5e5240", kind: KIND.bare };

function curb(kit: Kit, a: P2, b: P2, y0: number): void {
  const wall = edgeWall(a, b);
  if (wall.length < 4) return;
  const poly = ccw([
    onWall(wall, 0.4, -0.15),
    onWall(wall, wall.length - 0.4, -0.15),
    onWall(wall, wall.length - 0.4, 0.35),
    onWall(wall, 0.4, 0.35),
  ]);
  kit.prism(poly, y0, y0 + 0.22, CURB, CURB, CURB);
}

function worn(kit: Kit, at: P2, rx: number, rz: number, y: number, paint: Paint): void {
  const ring = ngon(at[0], at[1], Math.max(rx, rz), 14).map(([x, z]) => {
    const dx = x - at[0], dz = z - at[1];
    const ang = Math.atan2(dz, dx);
    return [at[0] + Math.cos(ang) * rx, at[1] + Math.sin(ang) * rz] as P2;
  });
  kit.cap(ccw(ring), y, paint);
}

export const lowerField: Landmark = {
  name: "lower-field",
  replaces: [],
  needs: ["way/20168831"],
  build(kit) {
    kit.frame("lower-field");
    kit.datum = kit.ground([0, 0]);
    const y0 = 0.06;
    const lawn = ccw([...LAWN]);
    // Curb on the south and east edges that meet the city and the avenue (visitor-facing).
    for (let i = 3; i <= 7; i++) {
      curb(kit, lawn[i]!, lawn[(i + 1) % lawn.length]!, y0);
    }
    // Low hedge band just inside the Sherbrooke-facing curb.
    const south0 = lawn[6]!;
    const south1 = lawn[7]!;
    const hedgeWall = edgeWall(south0, south1);
    const hedge = ccw([
      onWall(hedgeWall, 4, 1.2),
      onWall(hedgeWall, hedgeWall.length - 4, 1.2),
      onWall(hedgeWall, hedgeWall.length - 4, 2.4),
      onWall(hedgeWall, 4, 2.4),
    ]);
    kit.prism(hedge, y0, y0 + 0.85, HEDGE, HEDGE, HEDGE);
    // Worn gathering patches near the origin (vertex average of the OSM outline).
    worn(kit, [2, 8], 9, 6.5, y0 + 0.04, DIRT);
    worn(kit, [-6, -4], 5.5, 4, y0 + 0.045, DIRT_DARK);
    worn(kit, [12, -10], 4, 3.2, y0 + 0.04, DIRT);
    worn(kit, [-18, 20], 3.5, 2.8, y0 + 0.04, DIRT);
  },
};
