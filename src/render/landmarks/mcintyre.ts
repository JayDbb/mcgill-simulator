/**
 * The McIntyre Medical Sciences Building (FEAT-201.7), modelled by hand: a round white tower
 * with a deep sunshade over the window band of every storey, vertical piers and a dark capping
 * band, standing on a podium of bush-hammered concrete whose curved wall is ribbed with
 * vertical fins, and a heavy cantilevered concrete block over the Pine side.
 *
 * Verified: the podium is the OSM outline of way/1434436103 (inside the pack bounds, as the
 * recorded decision OPS-001.5 requires), whose curved west side is an arc of radius 28 m about
 * (-549, 74.7); the tower is concentric with it. Approximated by eye from photographs
 * (docs/provenance/landmark-references.json and one more, from below): the tower radius, 13
 * storeys, sunshade depth, fin spacing and the size and place of the cantilevered block. Every
 * height is a guess. The sculpture, the neighbouring buildings and all lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, ngon, rect, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { PALETTE } from "../tokens.ts";
import { stone } from "./weather.ts";

export const MCINTYRE_HEIGHT = { base: 11.5, storey: 3.5, storeys: 13, roof: 59.5 } as const;

/** Centre and radius of the tower: concentric with the arc of the OSM outline (fitted by hand). */
const CENTRE: P2 = [-549, 74.7];
const RADIUS = 21;
const SIDES = 28;

const PODIUM: Paint = stone("concrete", "#c3c2bc", 0.35);
const FIN: Paint = stone("concrete", "#a6a7a3", 0.5);
const BLOCK: Paint = stone("concrete", "#a2a3a1", 0.5);
const WHITE: Paint = { surface: "smooth", color: "#e6e5df" };
const PIER: Paint = { surface: "smooth", color: "#d8d7d0" };
const SHADE: Paint = { surface: "smooth", color: "#efeee9" };
const CAP: Paint = { surface: "smooth", color: "#5a4c42", kind: KIND.bare };
const SNOW: Paint = { surface: "smooth", color: PALETTE.snowLight, kind: KIND.bare };
const GLASS: Paint = { surface: "smooth", color: "#2a3140", kind: KIND.bare };
const LOUVRE: Paint = { surface: "smooth", color: "#4b4038", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#9aa1a9";

/**
 * Where OSM way/1434436114 runs through the narrow neck of the outline: the ground storeys
 * stop on either side of it and the floors above bridge across. Each pair of corners closes
 * one of the two ground parts.
 */
const PASSAGE: readonly (readonly [P2, P2])[] = [
  [[-519.9, 85.4], [-522, 100.8]],
  [[-517.2, 105.3], [-513.2, 92.1]],
];

/** The two ground parts of the outline, and the neck between them that bridges the passage. */
function split(outline: readonly P2[]): { parts: P2[][]; neck: P2[] } {
  const index = ([s, d]: P2): number => {
    const distances = outline.map((p) => Math.hypot(p[0] - s, p[1] - d));
    return distances.indexOf(Math.min(...distances));
  };
  /** The corners from one to another, going round the outline. */
  const run = (from: P2, to: P2): P2[] => {
    const corners: P2[] = [];
    for (let i = index(from); corners.length <= outline.length; i = (i + 1) % outline.length) {
      corners.push(outline[i]!);
      if (i === index(to)) break;
    }
    return corners;
  };
  const [[a, b], [c, d]] = PASSAGE as [readonly [P2, P2], readonly [P2, P2]];
  // Each ground part runs from the second corner of its chord round to the first.
  return { parts: [run(b, a), run(d, c)], neck: [...run(a, d), ...run(c, b)] };
}

/** Where the hill climbs past the podium: a line n.p = HILL_LINE, with n = (-1, -1), cuts off the buried north-west corner. */
const HILL_LINE = 505;

/** One side of a line through a polygon (Sutherland-Hodgman): `keepHigh` keeps the side where -s-d is at least `HILL_LINE`. */
function clipHill(poly: readonly P2[], keepHigh: boolean): P2[] {
  const value = ([s, d]: P2): number => (-s - d - HILL_LINE) * (keepHigh ? 1 : -1);
  const out: P2[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const [va, vb] = [value(a), value(b)];
    if (va >= 0) out.push(a);
    if ((va >= 0) !== (vb >= 0)) {
      const t = va / (va - vb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
}

export const mcintyre: Landmark = {
  name: "mcintyre",
  replaces: ["way/1434436103"],
  build(kit) {
    kit.frame("mcintyre");
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/1434436103")!);
    // The ground along the Pine side, where the tower stands lowest.
    kit.datum = kit.ground([-515, 91]);
    const { base, storey, storeys, roof } = MCINTYRE_HEIGHT;
    const { parts, neck } = split(outline);
    // The podium: ground storeys either side of the passage, bridged by the neck.
    for (const whole of parts) {
      const low = clipHill(whole, false);
      const high = clipHill(whole, true);
      // The buried north-west corner shows only as a concrete terrace above the hill (an approximation).
      if (high.length >= 3) {
        const top = kit.highestGround(high) + 1.5;
        kit.prism(high, "ground", top, PODIUM, DECK);
        kit.solid(high, "ground", top);
      }
      const part = low.length >= 3 ? low : whole;
      kit.walls(part, "ground", base, PODIUM);
      kit.solid(part, "ground", base);
      eachWall(part, (wall) => {
        if (wall.length < 3) return;
        const count = Math.max(1, Math.round(wall.length / 2.4));
        const width = wall.length / count;
        for (let i = 0; i < count; i++) {
          const u = (i + 0.5) * width;
          // Tall slit windows between the fins, glowing in the concrete.
          opening(kit, wall, u, 2.4, 7.2, 0.95, { lit: 0.7, frame: FRAME });
          if (i % 4 === 3) kit.panel(wall, u - 0.5, u + 0.5, 0.3, 1.9, 0.06, GLASS);
          // Louvred plant vents high in the podium wall (the photograph shows them at its end).
          if (i % 5 === 2) {
            for (let y = 8.3; y < base - 0.7; y += 0.45) kit.slab(wall, u - 0.55, u + 0.55, y, y + 0.14, 0.1, LOUVRE);
          }
        }
        // Heavy vertical fins stand out of the wall to the parapet.
        for (let i = 0; i <= count; i++) {
          const u = Math.min(wall.length - 0.3, Math.max(0.3, i * width));
          kit.slab(wall, u - 0.3, u + 0.3, -0.2, base + 0.9, 0.55, FIN);
        }
        kit.slab(wall, 0, wall.length, base - 0.2, base + 0.1, 0.6, PODIUM);
      });
    }
    kit.prism(neck, base - 1.2, base, PODIUM, null, PODIUM);
    kit.solid(neck, base - 1.2, base);
    kit.cap(outline, base, DECK);

    // The cantilevered concrete block: it leaves the tower's south face over the Pine side, on two piers.
    const [cs, cd] = CENTRE;
    // Its plan is a wedge: square at the tower, chamfered to a blunt nose (by eye from the below-photograph).
    const block = ccw([[cs - 7, cd + 17], [cs + 4.2, cd + 17], [cs + 4.2, cd + 27], [cs + 0.8, cd + 31.5], [cs - 4.5, cd + 31.5], [cs - 7, cd + 27]]);
    kit.prism(block, base + 3, base + 12, BLOCK, SNOW, BLOCK);
    kit.solid(block, base + 3, base + 12);
    // A deeper, shorter step under its nose, and the piers that carry it.
    kit.prism(rect(cs - 5, cs + 2, cd + 25, cd + 30), base + 1.2, base + 3, BLOCK, null, BLOCK);
    for (const s of [cs - 6, cs + 2]) {
      const pier = rect(s, s + 2.2, cd + 20, cd + 22.5);
      kit.prism(pier, base - 0.4, base + 1.2, BLOCK, null);
      kit.solid(pier, base - 0.4, base + 3);
    }

    // The tower: a drum of white panels; each storey has a band of glazing under its own sunshade.
    const drum = ngon(cs, cd, RADIUS, SIDES, 0);
    kit.walls(drum, base, roof, WHITE);
    kit.cap(drum, roof, DECK);
    kit.solid(drum, base, roof);
    // The capping panel: a dark band round the top, a little proud of the drum.
    kit.walls(ccw(ngon(cs, cd, RADIUS + 0.2, SIDES, 0)), roof - 3, roof, CAP);
    const top = base + storeys * storey;
    eachWall(ccw(drum), (wall, k) => {
      const { length } = wall;
      for (let n = 0; n < storeys; n++) {
        const y = base + n * storey;
        // Two lights per face, a transom-high band under the sunshade.
        for (const side of [-1, 1]) opening(kit, wall, length / 2 + side * (length / 4), y + 0.55, y + 2.15, length / 2 - 0.35, { lit: 0.4, frame: FRAME });
        kit.slab(wall, 0.05, length - 0.05, y + 2.25, y + 2.38, 0.8, SHADE);
      }
      // A projecting pier on every second joint, running from the podium to above the cap.
      if (k % 2 === 0) kit.slab(wall, -0.35, 0.35, base - 0.2, roof + 0.6, 0.55, PIER);
      // The mullion down the middle of each face.
      kit.slab(wall, length / 2 - 0.07, length / 2 + 0.07, base, top, 0.2, PIER);
    });
    // The plant storey's louvres and roof parapet.
    kit.walls(ccw(ngon(cs, cd, RADIUS + 0.45, SIDES, 0)), roof, roof + 0.7, WHITE);
  },
};
