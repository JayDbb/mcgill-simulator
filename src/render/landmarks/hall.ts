/**
 * Redpath Hall (way/20168924), modelled by hand: the Romanesque stone hall beside the Redpath
 * Library with a tall slate pyramid tower, a rounded corner bay under a cone, a large gable of
 * tall arched windows, a hipped east block and a drum turret with a conical roof.
 *
 * Verified: the outline (OSM way/20168924). Approximated from photographs and from the outline's
 * shape (docs/provenance/landmark-references.json, assets/README.md): every height, the place of
 * the tower (the south-west end, behind the bump of short edges read as the rounded bay), which
 * end carries the gable, and the window rhythm. The south-east side is a party wall with the
 * library wing and is left plain. The stone is a cool grey-beige rock-faced ashlar (owner Street View photographs, read by eye; not pink), darker and rougher at the base; windows are round-headed.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, ngon, type At, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, spire } from "./stonework.ts";
import { cornerTurret } from "./ornament.ts";
import { ivy } from "./redpath.ts";
import { roundWindow } from "./hallwork.ts";

export const HALL_HEIGHT = { eave: 12.5, ridge: 21.4, tower: 28, apex: 35.4 } as const;

// Cool grey-beige rock-faced ashlar (photographs): lifted above the tile's mid grey with a wide tone spread, as arts.ts does.
const WALL: Paint = stone("greystone", "#c6c8c5", 1.4, 1.5);
const BASE: Paint = stone("rusticated", "#858988", 1.5, 1.3);
const TRIM: Paint = stone("smooth", "#c7c9c6");
const SLATE: Paint = { surface: "slate", color: "#f2f4f7" };
const BAND: Paint = { surface: "smooth", color: "#a3a29c", kind: KIND.bare };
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
    for (const [y0, y1] of [[eave + 6.5, top - 7.8]] as const) {
      if (y1 > y0 + 0.8) roundWindow(kit, wall, wall.length / 2, y0, y1, 0.8, TRIM, false, 3);
    }
    // A balustrade band under the belfry, then paired round arches on slim shafts.
    kit.panel(wall, 0.5, wall.length - 0.5, top - 6.2, top - 5.6, 0.12, SHADE);
    kit.slab(wall, 0.3, wall.length - 0.3, top - 5.7, top - 5.45, 0.3, TRIM);
    for (const du of [-2.8, -1.0, 1.0, 2.8]) {
      roundWindow(kit, wall, wall.length / 2 + du, top - 5.1, top - 2.9, 1.05, TRIM, false, 4);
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
  // The tower stands against this wall from t 82.3 to 90: windows behind it are never seen.
  const t0 = wall.origin[0] * A[0] + wall.origin[1] * A[1];
  const slope = wall.along[0] * A[0] + wall.along[1] * A[1];
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * L) / count;
    const t = t0 + u * slope;
    if (Math.abs(slope) > 0.9 && across(wall.origin) < -128 && t > 81 && t < 91) continue;
    // Tall round-headed windows on the ground floor, paired upper lights and small attic lights.
    roundWindow(kit, wall, u, 0.8, 3.9, bump ? 1.7 : 1.45, TRIM, false, 5);
    for (const du of [-0.55, 0.55]) kit.window(wall, u + du, 5.8, 8.3, 0.8, { lit: 0.5, surround: null, frame: FRAME });
    if (L < 15) kit.window(wall, u, 9.9, 11.5, 0.9, { lit: 0.35, surround: null, frame: FRAME });
  }
}

/** A gable front: two round-headed lights either side of a doorway or window below, four tall arched windows above. */
function gableFace(kit: Kit, wall: Wall & { length: number }, rise: number, entrance: boolean, span?: [number, number]): void {
  const { eave } = HALL_HEIGHT;
  const [u0, u1] = span ?? [0, wall.length];
  const L = u1 - u0;
  const mid = (u0 + u1) / 2;
  if (span) {
    // The street front (photographs): a plain base under a string course, then three very tall narrow arched
    // lights in a stepped group (the middle one tallest, wide stone hoods), and a small arcaded vent at the apex.
    kit.slab(wall, u0, u1, 4.3, 4.6, 0.28, TRIM);
    kit.slab(wall, u0, u1, eave - 0.9, eave + 0.1, 0.55, TRIM);
    const k = L / 16.4;
    for (const [du, spring] of [[-3.5, 14.6], [0, 16.6], [3.5, 14.6]] as const) {
      roundWindow(kit, wall, mid + du * k, 5.2, spring + (rise - 7.4) * 0.5, 1.7, TRIM, false, 6, 0.4);
    }
    kit.slab(wall, mid - 6 * k, mid + 6 * k, 4.9, 5.1, 0.3, TRIM);
    for (const du of [-0.65, 0, 0.65]) roundWindow(kit, wall, mid + du, eave + rise - 2.3, eave + rise - 1.6, 0.4, TRIM, false, 3, 0.12);
    kit.pediment(wall, u0 - 0.2, u1 + 0.2, eave + 0.1, rise, 0.05, WALL, TRIM, 0.45);
    return;
  }
  kit.slab(wall, 0, L, 4.3, 4.6, 0.28, TRIM);
  kit.slab(wall, 0, L, eave - 0.9, eave + 0.1, 0.55, TRIM);
  for (const du of entrance ? [-5.6, 5.6] : [-7.6, -3.8, 3.8, 7.6]) {
    roundWindow(kit, wall, mid + du, 0.8, 3.9, 1.45, TRIM, false, 5);
  }
  const k = L / 17.5;
  for (const [du, spring] of [[-4.4, 14.4], [0, 16.8], [4.4, 14.4]] as const) {
    roundWindow(kit, wall, mid + du * k, 5.2, spring + (rise - 7.9) * 0.2, 2.3, TRIM, true, 4, 0.5);
  }
  kit.slab(wall, mid - 7 * k, mid + 7 * k, 4.9, 5.1, 0.3, TRIM);
  kit.pediment(wall, -0.2, L + 0.2, eave + 0.1, rise, 0.05, WALL, TRIM, 0.45);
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
      // The north-east end is a gable front with the entrance. The south-west end faces Rue McTavish (OSM
      // way/263901278) and is the street front of the owner's photograph: a gable of tall arched lights with
      // the tower and the rounded bay at its left (north-west) corner and a turret at its right.
      const ne = wall.length > 15 && wall.out[1] < -0.7;
      const sw = wall.length > 8 && wall.out[1] > 0.7;
      if (ne) {
        gableFace(kit, wall, HALL_HEIGHT.ridge - 0.6 - eave, true);
        return;
      }
      if (sw) {
        // The gable spans the roof's full width (n -124.2 to -107.8), so that its apex is under the ridge.
        const u = (n: number): number => {
          const [x, z] = pt(wall.origin[0] * A[0] + wall.origin[1] * A[1], n);
          return (x - wall.origin[0]) * wall.along[0] + (z - wall.origin[1]) * wall.along[1];
        };
        const [a, b] = [u(-124.2), u(-107.8)];
        gableFace(kit, wall, HALL_HEIGHT.ridge - 0.6 - eave, false, [Math.min(a, b), Math.max(a, b)]);
        return;
      }
      // The long north-west face (the projecting wing) carries the tower and a plainer run of windows.
      side(kit, wall, wall.length < 5);
    });

    // One gable roof along the whole hall (its south-west end is the street gable); the north-west wing
    // beside the tower has a low shed roof.
    gableAlong(kit, 52.4, 90, -124.2, -107.8, eave, ridge - 0.6 - eave);
    shed(kit, 69, 90, -130.3, -124.2, eave, 2);

    // The rounded corner bay (photograph: a large drum under a cone beside the tower): a nine-sided drum that stands
    // about a metre proud of the outline's bump of short edges, with three arched lights low and a cone over a corbel ring.
    // Centred at (-154.4, 5.7) rather than the bump's own centre so that a lawn spot 4.8 m from it (camera-fuzz fixture) stays outside.
    const [bx, bz] = [-154.4, 5.7];
    const SIDES = 5;
    const drumBay = ngon(bx, bz, 4.9, SIDES);
    const bayTop = eave + 3.6;
    kit.solid(ngon(bx, bz, 4.8, SIDES), "ground", bayTop);
    // A rock-faced base storey, then (photograph) a projecting string course and three tiers on each canted face:
    // two of tall paired rectangular lights with stone mullions and a top tier of paired round-headed lights.
    kit.walls(drumBay, "ground", 4.2, BASE);
    kit.walls(drumBay, 4.2, bayTop, WALL);
    for (let k = 0; k < SIDES; k++) {
      const a = edgeWall(drumBay[k]!, drumBay[(k + 1) % SIDES]!);
      // Facets that face into the building are not seen.
      if (a.out[0] * -A[0] + a.out[1] * -A[1] > 0.45) continue;
      const m = a.length / 2;
      roundWindow(kit, a, m, 0.9, 3.0, 1.7, TRIM, false, 4);
      kit.slab(a, 0, a.length, 4.2, 4.65, 0.3, TRIM);
      kit.slab(a, 0, a.length, 8.0, 8.2, 0.16, TRIM);
      kit.slab(a, 0, a.length, 11.6, 11.85, 0.22, TRIM);
      for (const du of [-0.85, 0.85]) {
        kit.window(a, m + du, 5.0, 7.7, 0.8, { lit: 0.4, surround: null, frame: FRAME });
        kit.window(a, m + du, 8.5, 11.2, 0.8, { lit: 0.4, surround: null, frame: FRAME });
        roundWindow(kit, a, m + du, 12.1, 14.3, 1.05, TRIM, false, 4);
      }
    }
    kit.prism(ngon(bx, bz, 5.35, SIDES), bayTop - 0.7, bayTop + 0.2, TRIM, TRIM, null);
    // A battered rock-faced plinth round the foot of the bay.
    kit.walls(ngon(bx, bz, 5.15, SIDES), "ground", 1.1, BASE);
    // A steep slate cone with a finial, as in the photograph.
    spire(kit, ngon(bx, bz, 5.35, SIDES), bayTop + 0.2, bayTop + 8.8, SLATE);
    kit.prism(ngon(bx, bz, 0.14, 4), bayTop + 8.7, bayTop + 10.1, TRIM, TRIM, null);

    // The drum turret at the north corner, with its own cone.
    const [tx, tz] = pt(54.1, -122.5);
    const drum = ngon(tx, tz, 2.4, 12);
    kit.prism(drum, "ground", eave + 2.5, WALL, TRIM, null);
    kit.solid(drum, "ground", eave + 2.5);
    for (const [y0, y1] of [[1, 4.2], [6, 9.2]] as const) {
      for (let k = 0; k < 12; k += 6) {
        const a = edgeWall(drum[k]!, drum[(k + 1) % 12]!);
        roundWindow(kit, a, a.length / 2, y0, y1, 1, TRIM, false, 4);
      }
    }
    spire(kit, ngon(tx, tz, 2.75, 12), eave + 2.5, eave + 9.5, SLATE);
    cornerTurret(kit, pt(87.8, -109.4), 1.5, eave - 2, eave + 1.6, WALL, SLATE, TRIM, eave + 8, 8);

    tower(kit);
  },
};

/** A lean-to roof falling to the outer wall `n0`, rising `rise` to `n1` where it meets the main roof. */
function shed(kit: Kit, t0: number, t1: number, n0: number, n1: number, y: number, rise: number): void {
  const c = (t: number, n: number, h = 0): At => {
    const [x, z] = pt(t, n);
    return [x, y + h, z];
  };
  kit.quad([c(t0, n0), c(t0, n1, rise), c(t1, n1, rise), c(t1, n0)], [-N[0] * 0.5, 1, -N[1] * 0.5], SLATE);
  kit.triangle([c(t0, n0), c(t0, n1), c(t0, n1, rise)], [-A[0], 0, -A[1]], WALL);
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
