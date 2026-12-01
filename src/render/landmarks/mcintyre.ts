/**
 * The McIntyre Medical Building (FEAT-201.7), modelled by hand: a curved tower of ribbon
 * windows over pale panels, thin sunshades with snow on them above every window band,
 * tall vertical ribs, a louvred plant storey and a glazed base.
 *
 * Plan: the OSM outline of way/1434436103, which is inside the pack bounds, as the
 * recorded decision OPS-001.5 requires. One openly licensed photograph shows part of one
 * side (docs/provenance/landmark-references.json); the rest repeats it, and every height
 * is a guess. The sculpture, the neighbouring buildings and all lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import type { P2, Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { PALETTE } from "../tokens.ts";

export const MCINTYRE_HEIGHT = { base: 9, storey: 3.5, storeys: 12, roof: 56 } as const;

const PANEL: Paint = { surface: "smooth", color: "#d9d6cb" };
const RIB: Paint = { surface: "concrete", color: "#f3ead4" };
const SHADE: Paint = { surface: "smooth", color: "#9aa4b2" };
const SNOW: Paint = { surface: "smooth", color: PALETTE.snowLight, kind: KIND.bare };
const GLASS: Paint = { surface: "smooth", color: "#2a3140", kind: KIND.bare };
const LOUVRE: Paint = { surface: "smooth", color: "#4b4038", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#707882";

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
    for (const part of parts) {
      kit.walls(part, "ground", base, GLASS);
      kit.solid(part, "ground", roof);
      eachWall(part, (wall) => {
        const columns = Math.max(1, Math.round(wall.length / 2.6));
        const width = wall.length / columns;
        for (let i = 0; i < columns; i++) {
          for (const y of [0.8, 5]) {
            opening(kit, wall, (i + 0.5) * width, y, y + 3.2, Math.max(0.5, width - 0.25), { lit: 0.6, frame: FRAME });
          }
        }
      });
    }
    kit.cap(neck, base, PANEL, -1);
    kit.solid(neck, base, roof);
    kit.walls(outline, base, roof, PANEL);
    kit.cap(outline, roof, DECK);
    let run = 0;
    eachWall(outline, (wall) => {
      const { length } = wall;
      const columns = Math.max(1, Math.round(length / 2.6));
      const width = length / columns;
      for (let i = 0; i < columns; i++) {
        const u = (i + 0.5) * width;
        for (let k = 0; k < storeys; k++) {
          const y = base + k * storey;
          opening(kit, wall, u, y + 1.4, y + 3.1, Math.max(0.5, width - 0.14), { lit: 0.38, frame: FRAME });
        }
        kit.panel(wall, u - width / 2 + 0.2, u + width / 2 - 0.2, base + storeys * storey + 0.7, roof - 0.8, 0.07, LOUVRE);
      }
      for (let k = 0; k <= storeys; k++) {
        const y = base + k * storey;
        if (kit.ground(wall.origin) > y - 0.5) continue;
        if (k < storeys) {
          kit.slab(wall, 0, length, y + 3.2, y + 3.32, 0.55, SHADE);
          kit.slab(wall, 0, length, y + 3.32, y + 3.42, 0.52, SNOW);
        }
      }
      kit.slab(wall, 0, length, base - 0.5, base + 0.3, 0.45, RIB);
      kit.slab(wall, 0, length, roof - 0.5, roof + 0.4, 0.3, RIB);
      // A rib about every seven metres round the curve.
      run += length;
      if (run >= 7) {
        run = 0;
        kit.slab(wall, 0, Math.min(0.7, length), base - 0.5, roof + 0.6, 0.65, RIB);
      }
    });
  },
};
