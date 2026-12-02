/**
 * H. Vincent Meredith's Stables / Lady Meredith House annex, modelled by hand: red brick
 * with a slate mansard wing (three dormers) beside a taller brick gable end with a fat
 * arched window, and metal door canopies. Lettering is left out.
 *
 * Plan: the OSM outline of way/340257871 (unnamed; Commons GPS matches this footprint
 * beside Lady Meredith House). Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the courtyard elevation; other sides
 * and heights are guesses (pack height ~8.1 m).
 *
 * Frame: +s along the long axis; the building sits in negative d. The Commons courtyard
 * face is the south envelope (d ≈ −13, out toward more negative d / Lady Meredith).
 * On pose `bg`, high u reads left (mansard) and low u right (gable).
 */
import { KIND } from "../facades/geometry.ts";
import { skirtRoof } from "./campusShared.ts";
import { mansardDormer, type MansardSlope } from "./houseRoofs.ts";
import { ccw, edgeWall, onWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { footed } from "./footings.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const MEREDITH_STABLES_HEIGHT = {
  lobby: 3.4, storey: 2.9, eave: 6.4, mansard: 9.2, gable: 11.8,
} as const;

const AXIS: readonly [number, number] = [18.56, -26.67];
const ORIGIN: readonly [number, number] = [-480.96, 10.90];
/** South courtyard envelope (OSM recesses sit near d = −12…−16). */
const FRONT = edgeWall([0, -13], [32.49, -13]);

const WALL: Paint = brick("#82463e");
const TRIM: Paint = stone("smooth", "#d4ccc0");
const SLATE: Paint = { surface: "slate", color: "#40444a", kind: KIND.bare };
const METAL: Paint = { surface: "smooth", color: "#3a3e44", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#6a6860" };
const GLASS: Paint = { surface: "smooth", color: "#101218", kind: KIND.bare };
const FRAME = "#2a2826";

function canopy(kit: Kit, wall: Wall, u: number, y: number, span = 1.6, out = 2.4): void {
  kit.slab(wall, u - span, u + span, y, y + 0.22, out, METAL);
  // Two slim posts at the outer corners (the inner side rests on the wall).
  for (const side of [-1, 1] as const) {
    const [s, d] = onWall(wall, u + side * (span - 0.12), out - 0.15);
    kit.box(s - 0.07, s + 0.07, d - 0.07, d + 0.07, 0.1, y, METAL);
  }
}

export const meredithStables: Landmark = {
  name: "meredith-stables",
  replaces: ["way/340257871"],
  build(kit) {
    kit.frame("meredith-stables", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/340257871");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, eave, mansard, gable } = MEREDITH_STABLES_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);

    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const south = wall.out[1]! < -0.5 && wall.length > 8;
      const bays = south ? Math.max(2, Math.floor(wall.length / 4.2)) : Math.max(1, Math.floor(wall.length / 4.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        opening(kit, wall, u, 0.55, lobby - 0.3, Math.min(1.5, bayW - 0.75), {
          lit: 0.35, frame: FRAME, surround: "#d4ccc0", hood: "flat",
        });
        opening(kit, wall, u, lobby + 0.35, lobby + storey - 0.35, Math.min(1.35, bayW - 0.8), {
          lit: 0.3, frame: FRAME, surround: "#d4ccc0", hood: "flat",
        });
      }
      kit.slab(wall, 0, wall.length, eave - 0.25, eave + 0.2, 0.4, TRIM);
      if (south) kit.slab(wall, 0, wall.length, lobby - 0.08, lobby + 0.18, 0.28, TRIM);
    });

    const L = FRONT.length;

    // The courtyard walls as the outline has them: the gable end (d = -13), the mansard wing stepped out to
    // d = -16.6 and the east return at d = -11.9. Doors, canopies and dormers go on these, not on the d = -13
    // envelope, which lies inside the wing (an earlier version buried them there).
    const WING_A = edgeWall([12.6, -16.6], [22.2, -16.6]);
    const WING_B = edgeWall([22.2, -11.9], [32.49, -11.9]);
    // The unmapped ground in front of the wings is brick paving (no geometry, so it follows the slope).
    kit.paved([[12.0, -16.8], [33.0, -16.8], [33.0, -21.5], [12.0, -21.5]]);

    // Metal canopies over the courtyard doors.
    for (const wall of [WING_A, WING_B] as const) {
      const u = wall.length / 2;
      canopy(kit, wall, u, lobby + 0.15, 1.55, 2.6);
      opening(kit, wall, u, 0.2, lobby - 0.15, 1.55, {
        lit: 0.5, frame: FRAME, surround: "#d4ccc0", opening: "portal",
      });
    }

    // Mansard wing: a sloped slate skirt with two gabled dormers on each courtyard wall.
    const slope: MansardSlope = { eave, inset: 2.0, rise: mansard - eave };
    skirtRoof(kit, outline, eave, slope.inset, slope.rise, SLATE, DECK);
    for (const wall of [WING_A, WING_B] as const) {
      for (const t of [0.22, 0.78] as const) {
        mansardDormer(kit, wall, slope, wall.length * t, 1.7, 0.3, 1.6, 0.8, TRIM, SLATE, { lit: 0.3, frame: FRAME });
      }
    }

    // Projecting brick gable bay with fat arched window (pose bg → right / low u).
    const u0 = L * 0.02;
    const u1 = L * 0.38;
    const mid = (u0 + u1) / 2;
    const depth = 1.7;
    const bay = ccw([
      onWall(FRONT, u0, -0.2),
      onWall(FRONT, u1, -0.2),
      onWall(FRONT, u1, depth),
      onWall(FRONT, u0, depth),
    ]);
    kit.prism(bay, footed(kit, bay, 0.05), eave + 0.15, WALL, DECK, WALL);
    kit.prism(bay, eave + 0.1, gable, WALL, SLATE, WALL);
    kit.pediment(FRONT, u0, u1, eave + 0.1, gable - eave, depth + 0.35, WALL, SLATE, 0.4);
    const face: Wall = { ...FRONT, origin: onWall(FRONT, 0, depth) };

    opening(kit, face, mid, 0.45, lobby - 0.25, 2.8, {
      lit: 0.35, frame: FRAME, surround: "#d4ccc0", hood: "flat",
    });

    const sill = lobby + 0.35;
    const spring = sill + 2.55;
    const half = 1.85;
    // Stone ring only — no filled panel that reads as a cream plug.
    kit.slab(face, mid - half - 0.55, mid - half - 0.15, sill - 0.15, spring + 0.15, 0.35, TRIM);
    kit.slab(face, mid + half + 0.15, mid + half + 0.55, sill - 0.15, spring + 0.15, 0.35, TRIM);
    roundArch(kit, face, mid, sill, spring, half * 2, TRIM, {
      lit: 0.4, frame: FRAME, surround: "#ddd6ca",
    });
    kit.halfDisc(face, mid, spring, half + 0.75, 0.28, TRIM, 14);
    kit.halfDisc(face, mid, spring, half + 0.2, 0.38, GLASS, 14);
    kit.slab(face, mid - half - 0.5, mid + half + 0.5, spring - 0.1, spring + 0.22, 0.55, TRIM);

    for (const du of [-1.15, 1.15] as const) {
      opening(kit, face, mid + du, eave + 0.55, gable - 1.6, 1.1, {
        lit: 0.25, frame: FRAME, surround: "#d4ccc0", hood: "flat",
      });
    }
  },
};
