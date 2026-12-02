/**
 * The Redpath Museum (FEAT-102.4), modelled by hand.
 *
 * Plan: the OSM outline of way/20168831 with its front steps simplified. The front is
 * estimated by eye from openly licensed photographs (docs/provenance/landmark-references.json),
 * scaled by the outline's widths. Roofs behind the pediment, the chimney and all side and rear
 * windows are guesses. Carving is reduced to plain discs and blocks; the banners, their
 * lettering and their shields are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ARTS_AXIS } from "./arts.ts";
import { dentils, outlineQuoins } from "./ornament.ts";
import { bays, edgeWall, frontWall, MIN_BARRIER, ngon, rect, type Kit, type P2, type Paint } from "./kit.ts";
import { stone } from "./weather.ts";
import { banner, corinthian, ivy, palmette, scroll, shade } from "./redpath.ts";
import { carvedPanel } from "./ornament.ts";
import type { Landmark } from "./landmark.ts";

/** Middle of the front along s, and the two front planes. */
const MID = -28.2;
const PAVILION_FRONT = -153.6;
const WING_FRONT = -157.6;
export const MUSEUM_HEIGHT = { landing: 1.9, belt: 7.8, wing: 14.6, pavilion: 19.2, apex: 22.4 } as const;

export const MUSEUM_PLAN: readonly P2[] = [
  [-40.4, WING_FRONT], [-35.3, WING_FRONT], [-35.3, PAVILION_FRONT], [-21.1, PAVILION_FRONT], [-21.1, WING_FRONT],
  [-16.4, WING_FRONT], [-16.6, -166.4], [-18, -166.4], [-18, -179.3], [-16.8, -179.3], [-16.9, -189.4], [-19.5, -189.4],
  [-21, -192], [-23, -193.9], [-25.3, -195.2], [-27.4, -195.8], [-29.8, -195.9], [-31.9, -195.5], [-34, -194.6],
  [-36, -193.2], [-37.6, -191.2], [-38.7, -188.8], [-40.9, -188.8], [-40.9, -178.4], [-39.4, -178.5], [-39.3, -166.4],
  [-40.5, -166.4],
];

// The photographs show a cool blue-grey limestone, so the tint is cooler than the old warm one.
const WALL: Paint = stone("greystone", "#e9ecf1");
const BASE: Paint = stone("rusticated", "#e4e8ee");
const TRIM: Paint = stone("smooth", "#c4beae");
const SHADOW: Paint = { surface: "smooth", color: "#6f6a5f", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const METAL: Paint = { surface: "slate", color: "#d8dce6", kind: KIND.bare };
const STEP: Paint = { surface: "smooth", color: "#918e88" };
const LAMP: Paint = { surface: "smooth", color: "#ffe2ad", kind: KIND.lit, lit: 1.8 };
const IRON: Paint = { surface: "smooth", color: "#1c1f27", kind: KIND.bare };
/** The two street banners: an estimate of their colour (rose-red in the photographs). */
const CLOTH: Paint = { surface: "smooth", color: "#d23d6c", kind: KIND.bare };
const LEAF: Paint = { surface: "smooth", color: "#bdb8aa", kind: KIND.bare };

function pavilion(kit: Kit): void {
  const { belt, wing, pavilion: top, apex } = MUSEUM_HEIGHT;
  const [left, right] = [MID - 7.1, MID + 7.1];
  const upper = rect(left, right, -178, PAVILION_FRONT - 0.02);
  kit.prism(upper, wing, top, WALL, DECK);
  kit.solid(upper, wing, top);
  const wall = frontWall(PAVILION_FRONT);

  // Three tall windows with a transom each, between four columns, washed with warm light.
  kit.panel(wall, MID - 5.3, MID + 5.3, belt + 0.5, 15.4, 0.07, { surface: "smooth", color: "#8d877a", kind: KIND.lit, lit: 0.22 });
  for (const offset of [-3.25, 0, 3.25]) {
    kit.window(wall, MID + offset, 8.7, 12.8, 2.3, { lit: 0.8, surround: null });
    kit.window(wall, MID + offset, 13.3, 15.1, 2.3, { lit: 0.6, surround: null });
    kit.slab(wall, MID + offset - 1.2, MID + offset + 1.2, 12.9, 13.2, 0.24, TRIM);
  }
  for (const offset of [-4.88, -1.62, 1.62, 4.88]) {
    kit.column(MID + offset, PAVILION_FRONT + 0.5, 0.36, belt + 0.45, 15.4, "#c9ccd2", 10, 0.14);
    corinthian(kit, MID + offset, PAVILION_FRONT + 0.5, 0.3, 15.25, LEAF, { ...LEAF, color: shade("#bdb8aa", 0.7) });
  }
  // Broad end piers.
  for (const offset of [-6.15, 6.15]) {
    kit.slab(wall, MID + offset - 0.72, MID + offset + 0.72, belt + 0.4, 15.4, 0.42, TRIM);
    kit.panel(wall, MID + offset - 0.36, MID + offset + 0.36, 9, 14.4, 0.5, SHADOW);
  }
  // Two tall banners hang on the outer faces of the end piers (lettering and shields left out).
  for (const offset of [-6.15, 6.15]) {
    banner(kit, wall, MID + offset, belt + 1.6, 14.4, 1.25, 0.5 + 0.2, CLOTH);
    carvedPanel(kit, wall, MID + offset, 14.55, 15.35, 0.8, TRIM);
  }
  kit.slab(wall, left - 0.1, right + 0.1, belt, belt + 0.45, 1, TRIM);
  // Entablature and the frieze with its row of round ornaments.
  kit.slab(wall, left - 0.1, right + 0.1, 15.4, 16.3, 0.85, TRIM);
  kit.slab(wall, left, right, 16.3, 18.5, 0.12, WALL);
  for (let i = -4; i <= 4; i++) {
    kit.disc(wall, MID + i * 1.44, 17.4, 0.48, 0.2, SHADOW);
    kit.disc(wall, MID + i * 1.44, 17.4, 0.27, 0.27, TRIM, 6);
  }
  kit.slab(wall, left - 0.45, right + 0.45, 18.5, top + 0.1, 0.7, TRIM);
  dentils(kit, wall, left - 0.3, right + 0.3, 18.05, TRIM, 0.5, 0.4, 0.9);
  // Raking dentils up the pediment, as flat teeth under the slope.
  kit.panel(wall, MID - 0.8, MID + 0.8, top + 0.9, top + 1.7, 0.4, SHADOW);
  kit.disc(wall, MID, top + 1.1, 0.5, 0.45, TRIM, 8);
  kit.pediment(wall, left - 0.45, right + 0.45, top + 0.1, apex - top - 0.1, 0.35, WALL, TRIM, 0.4);
  kit.gableRoof(left - 0.6, right + 0.6, -178.3, PAVILION_FRONT + 0.5, top + 0.4, apex - top, METAL, WALL);
  // The palmette on the apex and a scrolled acroterion at each foot of the pediment.
  const roofWall = frontWall(PAVILION_FRONT + 0.2);
  palmette(kit, roofWall, MID, apex + 0.05, 1.7, 0.2, TRIM);
  scroll(kit, roofWall, left - 0.5, top + 0.35, 1.3, 0.25, TRIM, -1);
  scroll(kit, roofWall, right + 0.5, top + 0.35, 1.3, 0.25, TRIM, 1);

  // Ground floor: the carved doorway and two narrow windows.
  const stone: Paint = { surface: "smooth", color: "#c9c2b0", kind: KIND.lit, lit: 0.2 };
  kit.panel(wall, MID - 1.7, MID + 1.7, MUSEUM_HEIGHT.landing, 7.2, 0.07, stone);
  kit.window(wall, MID, MUSEUM_HEIGHT.landing, 5.2, 2.2, { lit: 0.9, surround: null, opening: "portal" });
  kit.panel(wall, MID - 1.1, MID + 1.1, 5.55, 6.75, 0.14, SHADOW);
  carvedPanel(kit, wall, MID, 5.65, 6.65, 1.9, TRIM);
  for (const side of [-1, 1]) kit.slab(wall, MID + side * 1.9 - 0.12, MID + side * 1.9 + 0.12, 4.2, 7, 0.4, TRIM);
  kit.slab(wall, MID - 1.9, MID + 1.9, 6.95, 7.3, 0.35, TRIM);
  for (const offset of [-3.5, 3.5]) {
    kit.window(wall, MID + offset, 2.3, 5.1, 1.25, { lit: 0.8 });
    kit.window(wall, MID + offset, 5.55, 6.6, 1.25, { lit: 0.4 });
  }

  // The flight (a mapped lamp stands just beside it), with rough-cut cheek walls, ivy and a lamp on each.
  const front = PAVILION_FRONT + 3.8;
  kit.stairs(MID - 4.4, MID + 4.4, PAVILION_FRONT, front, 0, MUSEUM_HEIGHT.landing, 11, STEP);
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [MID - 6.8, MID - 4.4] : [MID + 4.4, MID + 6.8];
    const cheek = rect(a, b, PAVILION_FRONT, PAVILION_FRONT + 3);
    const wallTop = Math.max(2.1, kit.highestGround(cheek) + MIN_BARRIER);
    kit.mass(cheek, wallTop, BASE, TRIM);
    kit.box(a - 0.1, b + 0.1, PAVILION_FRONT, PAVILION_FRONT + 3.1, wallTop, wallTop + 0.15, TRIM);
    const outer = side < 0 ? a : b;
    const face = { origin: [outer, PAVILION_FRONT] as P2, along: [0, 1] as P2, out: [side, 0] as P2 };
    ivy(kit, face, 0.1, 2.9, kit.footing(cheek) + 0.6, wallTop - 0.1, `cheek ${side}`);
    const [ls, ld] = [(a + b) / 2, PAVILION_FRONT + 2];
    kit.prism(ngon(ls, ld, 0.09, 6), wallTop + 0.15, wallTop + 2, IRON);
    kit.prism(ngon(ls, ld, 0.34, 8), wallTop + 2, wallTop + 2.6, LAMP, LAMP, LAMP);
    kit.solid(ngon(ls, ld, 0.12, 6), wallTop + 0.15, wallTop + 2);
    kit.solid(ngon(ls, ld, 0.34, 8), wallTop + 2, wallTop + 2.6);
  }
}

export const museum: Landmark = {
  name: "redpath-museum",
  replaces: ["way/20168831"],
  build(kit) {
    kit.frame("redpath-museum", ARTS_AXIS);
    kit.datum = kit.ground([MID, PAVILION_FRONT + 3.8]);
    const { belt, wing } = MUSEUM_HEIGHT;
    const plan = [...MUSEUM_PLAN];
    kit.walls(plan, "ground", belt, BASE);
    kit.walls(plan, belt, wing, WALL);
    kit.cap(plan, wing, DECK);
    kit.solid(plan, "ground", wing);
    plan.forEach((a, i) => {
      const edge = edgeWall(a, plan[(i + 1) % plan.length]!);
      kit.slab(edge, 0, edge.length, belt - 0.1, belt + 0.25, 0.18, TRIM);
      kit.slab(edge, 0, edge.length, wing - 0.7, wing + 0.1, 0.4, TRIM);
      kit.slab(edge, 0, edge.length, 12.6, 12.85, 0.14, TRIM);
      // Narrow windows on the sides and the rounded back.
      const facesFront = edge.out[1] > 0.9 && a[1] > -159;
      if (facesFront || edge.length < 1.9) return;
      for (const u of edge.length < 3.4 ? [edge.length / 2] : bays(0.3, edge.length - 0.3, 3.1)) {
        for (const [y0, y1] of [[2.4, 5.6], [8.9, 13]] as const) {
          const at: P2 = [edge.origin[0] + edge.along[0] * u, edge.origin[1] + edge.along[1] * u];
          if (kit.ground(at) < y0 - 0.2) kit.window(edge, u, y0, y1, 1.15, { lit: 0.35 });
        }
      }
    });
    const front = frontWall(WING_FRONT);
    for (const offset of [-9.45, 9.45]) {
      kit.window(front, MID + offset, 2.4, 5.9, 1.45, { lit: 0.55 });
      kit.window(front, MID + offset, 9, 12.1, 1.45, { lit: 0.6 });
      kit.window(front, MID + offset, 12.35, 13.65, 1.45, { lit: 0.4 });
    }
    // Low metal roofs over the wings, and the chimney behind the west one.
    kit.hipRoof(-40.3, -16.5, -166.3, WING_FRONT, wing + 0.15, 1.5, METAL);
    kit.box(-39, -37.4, -171, -169.4, wing, 21.5, WALL);
    kit.box(-39.2, -37.2, -171.2, -169.2, 21.5, 21.9, TRIM);
    outlineQuoins(kit, plan, 2.2, wing - 1, TRIM, 4);
    pavilion(kit);
  },
};
