/**
 * Morrice Hall (FEAT-201.6), modelled by hand: rough brown stone with pointed windows, a
 * square tower with a pale arcaded top storey, four round corner turrets and a steep
 * pyramid roof, a long wing under a steep slate roof lined with green-gabled dormers, and
 * an eight-sided end under its own pointed roof.
 *
 * Plan: the OSM outline of way/20168954. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the tower and the wing; exactly where
 * the tower stands on the outline, every height and the far sides are guesses. Carving,
 * finial crosses and signs are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, ngon, rect, sideWall, type At, type Kit, type P2, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, pointedArch, spire } from "./stonework.ts";
import { cornerTurret, dentils } from "./ornament.ts";
import { PALETTE } from "../tokens.ts";

export const MORRICE_HEIGHT = { eave: 9, ridge: 16.2, tower: 22, spire: 35 } as const;
/** The tower's square, flush with the south-east face of the wing. */
export const MORRICE_TOWER = { s0: -156.2, s1: -148.1, d0: 66.6, d1: 74.7 } as const;

// The photograph shows rough warm-grey stone, not the orange-brown the first guess gave.
// Lifted well above the tile's grey: the photograph shows pale warm grey-beige rock-faced stone.
const WALL: Paint = stone("greystone", "#e4d8bf", 1.2, 1.7);
const TRIM: Paint = stone("smooth", "#c9bda6");
const PALE: Paint = stone("smooth", "#e6e0cc");
const SLATE: Paint = { surface: "slate", color: "#d9c6c4" };
const GREEN: Paint = { surface: "smooth", color: PALETTE.verdigris, kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#2b2c34", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#5a5348";

function tower(kit: Kit): void {
  const { s0, s1, d0, d1 } = MORRICE_TOWER;
  const { tower: top, spire: apex } = MORRICE_HEIGHT;
  const square = rect(s0, s1, d0, d1);
  kit.mass(square, top - 4, WALL, DECK);
  kit.prism(square, top - 4, top, PALE, DECK);
  kit.solid(square, top - 4, top);
  eachWall(ccw(square), (wall) => {
    const mid = wall.length / 2;
    if (wall.out[0] > 0.9) {
      porch(kit, s1, (d0 + d1) / 2);
    } else {
      for (const du of [-1.4, 1.4]) pointedArch(kit, wall, mid + du, 2.4, 5.4, 1.1, TRIM, { lit: 0.4, frame: FRAME });
    }
    for (const du of [-1.1, 1.1]) pointedArch(kit, wall, mid + du, 13, 15.3, 1.25, TRIM, { lit: 0.4, frame: FRAME });
    kit.slab(wall, 0, wall.length, 11.7, 12.05, 0.25, TRIM);
    kit.slab(wall, 0, wall.length, top - 4.25, top - 3.8, 0.4, PALE);
    // The arcade: five narrow dark arches between pale shafts.
    for (let i = 0; i < 5; i++) {
      const u = mid + (i - 2) * 1.18;
      kit.panel(wall, u - 0.33, u + 0.33, top - 3.2, top - 1.5, 0.05, SHADE);
      kit.halfDisc(wall, u, top - 1.5, 0.33, 0.05, SHADE, 6);
      kit.slab(wall, u + 0.46, u + 0.72, top - 3.3, top - 1.4, 0.22, PALE);
    }
    kit.slab(wall, 0, wall.length, top - 0.45, top + 0.15, 0.42, PALE);
  });
  spire(kit, rect(s0 + 0.3, s1 - 0.3, d0 + 0.3, d1 - 0.3), top + 0.15, apex, SLATE);
  for (const [s, d] of [[s0, d0], [s1, d0], [s1, d1], [s0, d1]] as const) {
    kit.prism(ngon(s, d, 0.75, 12), top - 5, top + 2.2, PALE, PALE, PALE);
    kit.prism(ngon(s, d, 0.92, 12), top - 5.3, top - 5, TRIM, TRIM, TRIM);
    spire(kit, ngon(s, d, 0.95, 12), top + 2.2, top + 4.6, GREEN);
  }
}

/** The entrance porch on the campus face: a steep stone gablet over a deep pointed arch of three dark orders, with a buttress at each corner. */
function porch(kit: Kit, face: number, mid: number): void {
  const [back, front, half] = [face - 0.3, face + 2.4, 3.7];
  kit.box(back, front, mid - half, mid + half, "ground", 7.4, TRIM, PALE);
  const toward = (side: number): At => [0.5, 1, side];
  for (const side of [-1, 1] as const) {
    kit.quad([[back, 7.4, mid + side * half], [front, 7.4, mid + side * half], [front, 14, mid], [back, 14, mid]], toward(side), TRIM);
    kit.box(back, front + 0.45, mid + side * half - 0.4, mid + side * half + 0.4, "ground", 8.6, TRIM, PALE);
    kit.prism(rect(back, front + 0.45, mid + side * half - 0.4, mid + side * half + 0.4), 8.6, 10.2, PALE, PALE);
  }
  kit.triangle([[front, 7.4, mid - half], [front, 7.4, mid + half], [front, 14, mid]], [1, 0, 0], PALE);
  kit.triangle([[front + 0.05, 7.8, mid - half + 0.6], [front + 0.05, 7.8, mid + half - 0.6], [front + 0.05, 12.6, mid]], [1, 0, 0], WALL);
  // Three nested pointed orders, the innermost black: the deep reveal that makes the foot of the tower read from afar.
  const wall = sideWall(front, 1);
  const order = (w: number, off: number, paint: Paint): void => {
    kit.panel(wall, mid - w / 2, mid + w / 2, 0.2, 6, off, paint);
    kit.triangle([[front + off, 6, mid - w / 2], [front + off, 6, mid + w / 2], [front + off, 6 + w * 0.95, mid]], [1, 0, 0], paint);
  };
  order(6.4, 0.02, TRIM);
  order(5.4, 0.04, PALE);
  order(4.6, 0.06, SHADE);
  pointedArch(kit, wall, mid, 0.3, 5.1, 3.4, TRIM, { lit: 0.8, opening: "portal" });
}

/** A gabled dormer standing in the foot of the long roof, facing along s. */
function dormer(kit: Kit, d: number, face: number, facing: 1 | -1): void {
  const { eave } = MORRICE_HEIGHT;
  const back = face - facing * 2.4;
  const [lo, hi] = [Math.min(face, back), Math.max(face, back)];
  kit.box(lo, hi, d - 0.9, d + 0.9, eave, eave + 2.3, PALE, null);
  const apex = eave + 4.3;
  const ridgeBack = back - facing * 0.4;
  for (const side of [-1, 1]) {
    kit.quad([[face + facing * 0.15, eave + 2.15, d + side * 1.15], [ridgeBack, eave + 2.15, d + side * 1.15],
      [ridgeBack, apex, d], [face + facing * 0.15, apex, d]], [0, 1, side], GREEN);
  }
  kit.triangle([[face, eave + 2.3, d - 0.9], [face, eave + 2.3, d + 0.9], [face, apex - 0.15, d]], [facing, 0, 0], PALE);
  // The green-capped gablet tip (photograph).
  kit.triangle([[face + facing * 0.2, apex - 0.9, d - 0.4], [face + facing * 0.2, apex - 0.9, d + 0.4], [face + facing * 0.2, apex + 0.9, d]], [facing, 0, 0], GREEN);
  pointedArch(kit, sideWall(face, facing), d, eave + 0.5, eave + 1.7, 0.85, TRIM, { lit: 0.3, frame: FRAME });
}

/** Positive where the outline turns left at vertex `i`, which is a convex corner of a positively wound ring. */
function cross(ring: readonly P2[], i: number): number {
  const a = ring[(i + ring.length - 1) % ring.length]!;
  const b = ring[i]!;
  const c = ring[(i + 1) % ring.length]!;
  const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
  const [vx, vz] = [c[0] - b[0], c[1] - b[1]];
  return (ux * vz - uz * vx) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1);
}

export const morrice: Landmark = {
  name: "morrice",
  replaces: ["way/20168954"],
  build(kit) {
    kit.frame("morrice", [0.82, 0.574]);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/20168954")!);
    kit.datum = kit.ground([-146, 72]);
    const { eave, ridge } = MORRICE_HEIGHT;
    kit.walls(outline, "ground", eave, WALL);
    kit.cap(outline, eave, DECK);
    kit.solid(outline, "ground", eave);
    eachWall(outline, (wall) => {
      kit.slab(wall, 0, wall.length, eave - 0.3, eave + 0.2, 0.32, TRIM);
      if (wall.length > 3) dentils(kit, wall, 0.3, wall.length - 0.3, eave - 0.7, PALE, 0.7, 0.35, 0.3);
      if (wall.length < 2.8) return;
      const count = Math.max(1, Math.floor(wall.length / 3));
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        pointedArch(kit, wall, u, 2, 5.2, 1.4, TRIM, { lit: 0.35, frame: FRAME });
      }
      for (let i = 0; i <= count; i++) {
        const u = Math.min(wall.length - 0.25, Math.max(0.25, (i * wall.length) / count));
        kit.slab(wall, u - 0.22, u + 0.22, kit.ground([wall.origin[0] + wall.along[0] * u,
          wall.origin[1] + wall.along[1] * u]) - 0.3, 6.4, 0.34, WALL);
      }
    });

    // The long wing: a steep slate roof with a stone gable at its far end.
    kit.gableRoof(-163.2, -148.4, 70, 96.4, eave + 0.15, ridge - eave, SLATE, WALL);
    for (let d = 78; d <= 93.5; d += 3.1) {
      dormer(kit, d, -148.6, 1);
      dormer(kit, d, -162.9, -1);
    }
    // The northern block and the eight-sided end.
    kit.hipRoof(-165.9, -149.4, 57.7, 70, eave + 0.15, 5.4, SLATE);
    const apse: P2[] = [[-149.4, 57.8], [-146.3, 54.6], [-140.7, 54.6], [-137, 57.9], [-137.2, 63.6], [-141, 66.8],
      [-146.6, 66.6], [-149.4, 63.6]];
    spire(kit, apse, eave + 0.2, 17.4, SLATE);
    kit.prism(ngon(-143.2, 60.7, 0.45, 8), 16.4, 18.6, GREEN);
    tower(kit);
    // Corbelled corner turrets with slate cones on the two convex outline corners nearest the street.
    const corners = outline
      .map((p, i) => ({ p, i, turn: cross(outline, i) }))
      .filter((c) => c.turn > 0.3)
      .sort((a, b) => b.p[1] - a.p[1])
      .slice(0, 2);
    for (const { p } of corners) {
      cornerTurret(kit, p, 1.35, eave - 3.4, eave + 2.6, WALL, SLATE, TRIM, ridge + 3.4, 12);
    }
  },
};
