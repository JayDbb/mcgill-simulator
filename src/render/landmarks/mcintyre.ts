/**
 * The McIntyre Medical Building (FEAT-201.7), modelled by hand: a curved tower of dark
 * board-marked concrete and deep-set glazing, with heavy vertical piers that stand above the
 * parapet, a transom every second storey, solid stair and lift shafts that rise out of the
 * roof, a louvred plant storey and a canopied glass entrance in the base. *
 * Plan: the OSM outline of way/1434436103, which is inside the pack bounds, as the
 * recorded decision OPS-001.5 requires. One openly licensed photograph shows part of one
 * side (docs/provenance/landmark-references.json); the rest repeats it, and every height
 * is a guess. The sculpture, the neighbouring buildings and all lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { onWall, type P2, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { PALETTE } from "../tokens.ts";

export const MCINTYRE_HEIGHT = { base: 9, storey: 3.5, storeys: 12, roof: 56 } as const;

const PANEL: Paint = { surface: "concrete", color: "#99a0a9" };
const SHAFT: Paint = { surface: "concrete", color: "#8a9099" };
const SLIT: Paint = { surface: "smooth", color: "#1c2230", kind: KIND.bare };
const RIB: Paint = { surface: "concrete", color: "#aeb3ba" };
const PIER: Paint = { surface: "concrete", color: "#79808a" };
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
    // The entrance bay: the wall nearest the Pine side, where the ground is lowest.
    const entry = [-515, 91] as const;
    let nearest = 0;
    let best = Infinity;
    eachWall(outline, (wall, i) => {
      const mid = onWall(wall, wall.length / 2);
      const gap = Math.hypot(mid[0] - entry[0], mid[1] - entry[1]);
      if (wall.length > 6 && gap < best) [best, nearest] = [gap, i];
    });
    eachWall(outline, (wall, wallIndex) => {
      const { length } = wall;
      const columns = Math.max(1, Math.round(length / 5.4));
      const width = length / columns;
      // Vary the shaft and bay pattern per face so walls do not read as one repeated strip.
      const shaftPhase = (wallIndex * 3 + Math.round(length)) % 5;
      for (let i = 0; i < columns; i++) {
        const u = (i + 0.5) * width;
        // A solid stair and lift shaft in some bays: no windows, standing out and rising above the roof.
        const shaft = (i + shaftPhase) % 5 === 2 && width > 4.5;
        if (shaft) {
          const rise = roof + 2.8 + ((i + wallIndex) % 3) * 0.7;
          kit.slab(wall, u - width / 2 + 0.7, u + width / 2 - 0.7, base, rise, 1.35, SHAFT);
          kit.slab(wall, u - width / 2 + 0.6, u + width / 2 - 0.6, rise, rise + 0.45, 1.45, RIB);
          kit.panel(wall, u - 0.12, u + 0.12, base + 3, roof - 2, 1.4, SLIT);
          continue;
        }
        // Glazing in deep recesses between the piers: a pair of tall lights to each storey.
        const lit = 0.28 + ((i * 17 + wallIndex * 11) % 5) * 0.06;
        for (let k = 0; k < storeys; k++) {
          const y = base + k * storey;
          for (const side of [-1, 1]) {
            opening(kit, wall, u + side * (width / 4 - 0.1), y + 0.5, y + 3.05, Math.max(0.5, width / 2 - 0.9), { lit, frame: FRAME });
          }
        }
        if ((i + wallIndex) % 2 === 0) {
          kit.panel(wall, u - width / 2 + 0.5, u + width / 2 - 0.5, base + storeys * storey + 0.7, roof - 0.8, 0.07, LOUVRE);
        } else {
          for (let y = base + storeys * storey + 0.9; y < roof - 1; y += 0.55) {
            kit.slab(wall, u - width / 2 + 0.55, u + width / 2 - 0.55, y, y + 0.12, 0.14, LOUVRE);
          }
        }
      }
      // Deep piers between the bays, standing above the parapet, and a heavy transom every second storey.
      for (let i = 0; i <= columns; i++) {
        const u = Math.min(length - 0.35, Math.max(0.35, i * width));
        kit.slab(wall, u - 0.35, u + 0.35, base - 0.4, roof + 1.4, 0.95, PIER);
      }
      for (let k = 2; k < storeys; k += 2) {
        const y = base + k * storey - 0.4;
        if (kit.ground(wall.origin) > y - 0.5) continue;
        kit.slab(wall, 0, length, y, y + 0.55, 0.75, PIER);
        kit.slab(wall, 0, length, y + 0.55, y + 0.65, 0.76, SNOW);
      }
      // The podium: a heavy plinth course and a deep parapet beam.
      kit.slab(wall, 0, length, base - 0.9, base + 0.4, 0.7, PIER);
      kit.slab(wall, 0, length, roof - 1.6, roof + 0.9, 0.55, PIER);
      kit.slab(wall, 0, length, roof + 0.9, roof + 1, 0.56, SNOW);
      if (wallIndex === nearest) {
        // The main entrance: a deep concrete canopy on two piers over a lit glass front.
        const mid = length / 2;
        kit.slab(wall, mid - 5, mid + 5, 4.6, 5.4, 3.4, RIB);
        kit.slab(wall, mid - 5, mid + 5, 5.4, 5.5, 3.4, SNOW);
        for (const du of [-3, -1, 1, 3]) opening(kit, wall, mid + du, 0.5, 4.2, 1.7, { lit: 0.95, opening: "portal" });
        for (const side of [-1, 1]) kit.slab(wall, mid + side * 4.6 - 0.35, mid + side * 4.6 + 0.35, 0, 4.6, 3.2, PIER);
      }
    });
  },
};
