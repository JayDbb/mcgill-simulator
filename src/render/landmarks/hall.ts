/**
 * Redpath Hall (way/20168924), modelled by hand: the Romanesque stone hall beside the Redpath
 * Library with a tall slate pyramid tower, a rounded corner bay under a cone, a large gable of
 * tall arched windows, a hipped east block and a drum turret with a conical roof.
 *
 * Verified: the outline (OSM way/20168924). Approximated from photographs and from the outline's
 * shape (docs/provenance/landmark-references.json, assets/README.md): every height, the place of
 * the tower (the south-west end, behind the bump of short edges read as the rounded bay), which
 * end carries the gable, and the window rhythm. The south-east side is a party wall with the
 * library wing and is left plain. The stone is a pink-grey rock-faced stone, an estimate from the photograph; windows are round-headed.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, ngon, type At, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, spire } from "./stonework.ts";
import { cornerTurret } from "./ornament.ts";
import { ivy } from "./redpath.ts";
import { roundWindow } from "./hallwork.ts";

export const HALL_HEIGHT = { eave: 12.5, ridge: 20.5, tower: 27, apex: 41 } as const;

const WALL: Paint = stone("greystone", "#f4ded8");
const BASE: Paint = stone("rusticated", "#e6d0c8");
const TRIM: Paint = stone("smooth", "#e2d4c4");
const SLATE: Paint = { surface: "slate", color: "#b8bcc6" };
const BAND: Paint = { surface: "smooth", color: "#b98473", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#272a35", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#4f5a52";

/** The hall's own frame: `t` runs along the long axis (south-west), `n` across it (south-east). */
const A: P2 = [-0.551, 0.833];
const N: P2 = [0.833, 0.551];
const pt = (t: number, n: number): P2 => [t * A[0] + n * N[0], t * A[1] + n * N[1]];
const across = (p: P2): number => p[0] * N[0] + p[1] * N[1];

/** The tall square tower: shaft with lancets, a belfry of round arches, a red band and the pyramid. */
function tower(kit: Kit): void {
  const { eave, tower: top, apex } = HALL_HEIGHT;
  const ring = ccw([pt(82.3, -130.6), pt(90, -130.6), pt(90, -123), pt(82.3, -123)]);
  kit.prism(ring, "ground", top, WALL, DECK);
  kit.solid(ring, "ground", top);
  eachWall(ring, (wall) => {
    // Pilaster strips at the corners, string courses and a corbelled belfry.
    kit.slab(wall, wall.length - 0.55, wall.length, 0.5, top - 0.3, 0.16, TRIM);
    kit.slab(wall, 0, wall.length, eave + 0.3, eave + 0.65, 0.3, TRIM);
    kit.slab(wall, 0, wall.length, top - 6.6, top - 6.3, 0.3, TRIM);
    // Narrow lancets up the shaft and a trio of round arches either side of the belfry.
    for (const [y0, y1] of [[eave + 1.4, eave + 4], [eave + 6, top - 7.6]] as const) {
      if (y1 > y0 + 0.8) roundWindow(kit, wall, wall.length / 2, y0, y1, 0.8, TRIM, false, 4);
    }
    for (const du of [-1.9, 0, 1.9]) {
      roundWindow(kit, wall, wall.length / 2 + du, top - 5.3, top - 2.9, 1.15, TRIM, false, 6);
    }
    kit.slab(wall, 0, wall.length, top - 0.6, top, 0.55, TRIM);
  });
  // The pale-red course under the slate, then the steep pyramid with a finial.
  const inner = ccw([pt(82.6, -130.3), pt(89.7, -130.3), pt(89.7, -123.3), pt(82.6, -123.3)]);
  kit.prism(inner, top, top + 0.7, BAND, BAND, null);
  // The slate pyramid overhangs the shaft a little, so that it reads as a heavy cap from the street.
  const eaves = ccw([pt(81.9, -131), pt(90.4, -131), pt(90.4, -122.6), pt(81.9, -122.6)]);
  kit.prism(eaves, top + 0.55, top + 0.7, SLATE, null, SLATE);
  spire(kit, eaves, top + 0.7, apex, SLATE);
  const [fx, fz] = pt(86.15, -126.8);
  kit.prism(ngon(fx, fz, 0.1, 4), apex, apex + 1.8, TRIM, TRIM, null);
}

/** Windows, string courses and a corbelled cornice on one side of the hall. */
function side(kit: Kit, wall: Wall & { length: number }, bump: boolean): void {
  const { eave } = HALL_HEIGHT;
  const L = wall.length;
  kit.slab(wall, 0, L, 4.3, 4.6, 0.28, TRIM);
  kit.slab(wall, 0, L, 8.6, 8.85, 0.22, TRIM);
  kit.slab(wall, 0, L, eave - 0.9, eave + 0.1, 0.55, TRIM);
  const count = Math.max(1, Math.round(L / (bump ? 4 : 3.2)));
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * L) / count;
    // Tall round-headed windows on the ground floor, paired upper lights and small attic lights.
    roundWindow(kit, wall, u, 0.8, 3.9, bump ? 1.7 : 1.45, TRIM, false, 8);
    for (const du of [-0.55, 0.55]) kit.window(wall, u + du, 5.8, 8.3, 0.8, { lit: 0.5, surround: null, frame: FRAME });
    kit.window(wall, u, 9.9, 11.5, 0.9, { lit: 0.35, surround: null, frame: FRAME });
  }
}

/** A gable front: two round-headed lights either side of a doorway or window below, four tall arched windows above. */
function gableFace(kit: Kit, wall: Wall & { length: number }, rise: number, entrance: boolean): void {
  const { eave } = HALL_HEIGHT;
  const L = wall.length;
  const mid = L / 2;
  kit.slab(wall, 0, L, 4.3, 4.6, 0.28, TRIM);
  kit.slab(wall, 0, L, eave - 0.9, eave + 0.1, 0.55, TRIM);
  for (const du of entrance ? [-6.4, -3.6, 3.6, 6.4] : [-7.6, -3.8, 3.8, 7.6]) {
    roundWindow(kit, wall, mid + du, 0.8, 3.9, 1.45, TRIM, false, 6);
  }
  const k = L / 17.5;
  for (const [du, spring] of [[-5.1, 13.9], [-1.7, 16.6], [1.7, 16.6], [5.1, 13.9]] as const) {
    roundWindow(kit, wall, mid + du * k, 5.2, spring + (rise - 7.9) * 0.2, 2, TRIM, true, 8);
  }
  kit.slab(wall, mid - 7 * k, mid + 7 * k, 4.9, 5.1, 0.3, TRIM);
  kit.pediment(wall, -0.2, L + 0.2, eave + 0.1, rise, 0.05, WALL, TRIM, 0.45);
  kit.disc(wall, mid, eave + rise - 1.3, 0.65, 0.12, TRIM, 10);
  kit.disc(wall, mid, eave + rise - 1.3, 0.42, 0.16, SHADE, 10);
  if (entrance) {
    kit.window(wall, mid, 0.4, 4.1, 2, { lit: 0.8, surround: "#d6cdb6", opening: "portal" });
    kit.halfDisc(wall, mid, 4.1, 1.5, 0.1, TRIM);
    ivy(kit, wall, 1, 4.5, 0.2, 4.6, "hall ivy");
  }
}

export const hall: Landmark = {
  name: "redpath-hall",
  replaces: ["way/20168924"],
  build(kit) {
    kit.frame("redpath-hall", [1, 0]);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/20168924")!);
    kit.datum = kit.ground([-152.5, -6]);
    const { eave, ridge } = HALL_HEIGHT;
    kit.walls(outline, "ground", 4.3, BASE);
    kit.walls(outline, 4.3, eave, WALL);
    kit.cap(outline, eave, DECK);
    // Collision stops half a metre short of the shared wall, so that it does not overlap the library's prism.
    kit.solid(outline.map((p): P2 => (across(p) > -109.5 ? [p[0] - N[0] * 0.5, p[1] - N[1] * 0.5] : p)), "ground", eave);
    // Everything but the party wall with the library wing (the south-east side, n above -109.5).
    eachWall(outline, (wall) => {
      const mid: P2 = [wall.origin[0] + wall.along[0] * wall.length / 2, wall.origin[1] + wall.along[1] * wall.length / 2];
      if (across(mid) > -109.5 || wall.length < 3) return;
      // The north-east end and the long north-west face are gable fronts with tall arched windows.
      const ne = wall.length > 15 && wall.out[1] < -0.7;
      const nw = wall.length > 19 && across(mid) < -128;
      if (ne || nw) {
        gableFace(kit, wall, ne ? HALL_HEIGHT.ridge - 0.6 - eave : ridge - eave, ne);
        return;
      }
      side(kit, wall, wall.length < 5);
    });

    // The big gabled block (ridge across the hall) and the lower hipped east block.
    gableOver(kit, 69, 90, -130.3, -107.8, eave, ridge - eave);
    gableAlong(kit, 52.4, 69, -124.2, -107.8, eave, ridge - 0.6 - eave);

    // The rounded corner bay: a cone over the bump of short edges at the west end.
    const bay: P2[] = [[-158.2, 3], [-157.9, 6.6], [-154.8, 8.9], [-151.3, 7.3], [-151.4, 3.4]];
    kit.prism(ccw(bay), eave, eave + 0.45, TRIM, TRIM, null);
    spire(kit, ngon(-154.4, 5.6, 4.7, 10), eave + 0.45, eave + 7.2, SLATE);

    // The drum turret at the north corner, with its own cone.
    const [tx, tz] = pt(54.1, -122.5);
    const drum = ngon(tx, tz, 2.4, 12);
    kit.prism(drum, "ground", eave + 2.5, WALL, TRIM, null);
    kit.solid(drum, "ground", eave + 2.5);
    for (const [y0, y1] of [[1, 4.2], [6, 9.2]] as const) {
      for (let k = 0; k < 12; k += 3) {
        const a = edgeWall(drum[k]!, drum[(k + 1) % 12]!);
        roundWindow(kit, a, a.length / 2, y0, y1, 1, TRIM, false, 5);
      }
    }
    spire(kit, ngon(tx, tz, 2.75, 12), eave + 2.5, eave + 9.5, SLATE);
    cornerTurret(kit, pt(53, -108.4), 0.9, eave - 2, eave + 1.6, WALL, SLATE, TRIM, eave + 7, 8);

    tower(kit);
  },
};

/** The main roof: a gable with its ridge across the long axis, gable ends facing north-west and south-east. */
function gableOver(kit: Kit, t0: number, t1: number, n0: number, n1: number, y: number, rise: number): void {
  const tm = (t0 + t1) / 2;
  const c = (t: number, n: number, h = 0): At => {
    const [x, z] = pt(t, n);
    return [x, y + h, z];
  };
  kit.quad([c(t0, n0), c(t0, n1), c(tm, n1, rise), c(tm, n0, rise)], [-A[0], 1, -A[1]], SLATE);
  kit.quad([c(t1, n1), c(t1, n0), c(tm, n0, rise), c(tm, n1, rise)], [A[0], 1, A[1]], SLATE);
  // Fill the south-east gable end, which meets the library.
  kit.triangle([c(t0, n1), c(t1, n1), c(tm, n1, rise)], [N[0], 0, N[1]], WALL);
}

/** A gable roof whose ridge runs along the hall; the north-east end is a gable front. */
function gableAlong(kit: Kit, t0: number, t1: number, n0: number, n1: number, y: number, rise: number): void {
  const nm = (n0 + n1) / 2;
  const c = (t: number, n: number, h = 0): At => {
    const [x, z] = pt(t, n);
    return [x, y + h, z];
  };
  kit.quad([c(t0, n0), c(t1, n0), c(t1, nm, rise), c(t0, nm, rise)], [-N[0], 1, -N[1]], SLATE);
  kit.quad([c(t1, n1), c(t0, n1), c(t0, nm, rise), c(t1, nm, rise)], [N[0], 1, N[1]], SLATE);
}
