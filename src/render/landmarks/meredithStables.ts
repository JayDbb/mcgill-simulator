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
import { ccw, edgeWall, onWall, type Kit, type Paint, type Wall } from "./kit.ts";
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

const WALL: Paint = brick("#8a4038");
const TRIM: Paint = stone("smooth", "#d4ccc0");
const SLATE: Paint = { surface: "slate", color: "#3a4048", kind: KIND.bare };
const METAL: Paint = { surface: "smooth", color: "#3a3e44", kind: KIND.bare };
const PAVE: Paint = brick("#7a5044");
const DECK: Paint = { surface: "flat", color: "#6a6860" };
const GLASS: Paint = { surface: "smooth", color: "#101218", kind: KIND.bare };
const FRAME = "#2a2826";

function canopy(kit: Kit, wall: Wall, u: number, y: number, span = 1.6, out = 2.4): void {
  kit.slab(wall, u - span, u + span, y, y + 0.22, out, METAL);
  kit.slab(wall, u - span, u + span, y - 0.08, y, out * 0.92, METAL);
  const [s0, d0] = onWall(wall, u - span + 0.12, 0.05);
  const [s1, d1] = onWall(wall, u + span - 0.12, 0.05);
  const [s0o, d0o] = onWall(wall, u - span + 0.12, out - 0.15);
  const [s1o, d1o] = onWall(wall, u + span - 0.12, out - 0.15);
  kit.box(Math.min(s0, s0o), Math.max(s0, s0o), Math.min(d0, d0o), Math.max(d0, d0o), 0.15, y, METAL);
  kit.box(Math.min(s1, s1o), Math.max(s1, s1o), Math.min(d1, d1o), Math.max(d1, d1o), 0.15, y, METAL);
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

    // Courtyard brick paving south of the envelope.
    kit.prism(ccw([
      onWall(FRONT, 0.4, 0.2),
      onWall(FRONT, L - 0.4, 0.2),
      onWall(FRONT, L - 0.4, 10),
      onWall(FRONT, 0.4, 10),
    ]), -0.04, 0.1, PAVE, PAVE, PAVE);

    // Metal canopies over courtyard doors.
    for (const t of [0.12, 0.55, 0.75] as const) {
      const u = L * t;
      canopy(kit, FRONT, u, lobby + 0.15, t < 0.2 ? 1.35 : 1.55, 2.6);
      opening(kit, FRONT, u, 0.2, lobby - 0.15, t < 0.2 ? 1.35 : 1.55, {
        lit: 0.5, frame: FRAME, surround: "#d4ccc0", opening: "portal",
      });
    }

    // Mansard wing with three projecting dormers (pose bg → left / high u).
    skirtRoof(kit, outline, eave, 2.0, mansard - eave, SLATE, DECK);
    for (const [u0, u1] of [[0.42, 0.56], [0.60, 0.74], [0.78, 0.92]] as const) {
      const face = ccw([
        onWall(FRONT, L * u0, -0.2),
        onWall(FRONT, L * u1, -0.2),
        onWall(FRONT, L * u1, 2.8),
        onWall(FRONT, L * u0, 2.8),
      ]);
      kit.prism(face, eave + 0.05, mansard + 0.45, TRIM, SLATE, TRIM);
      const mid = L * ((u0 + u1) / 2);
      const glassWall: Wall = { ...FRONT, origin: onWall(FRONT, 0, 2.75) };
      kit.panel(glassWall, mid - 0.7, mid + 0.7, eave + 0.55, mansard - 0.15, 0.12, GLASS);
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
    kit.prism(bay, 0.05, eave + 0.15, WALL, DECK, WALL);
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

    kit.slab(FRONT, 0.3, L - 0.3, 0.05, 0.85, 2.4, { surface: "smooth", color: "#1a1c20", kind: KIND.bare });
  },
};
