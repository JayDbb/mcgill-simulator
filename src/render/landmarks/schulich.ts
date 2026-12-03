/**
 * The Schulich Library of Science and Engineering, in the old Macdonald Physics Building
 * (FEAT-201.2), modelled by hand: weathered grey stone with a storey of tall round-headed
 * windows, a rounded two-tier porch under three open arches, a round corner pier, and a
 * steep roof with a copper eave, chimneys and a small round turret.
 *
 * Plan: the OSM outline of way/20168781 ("Macdonald Stewart Library"), whose curves give
 * the porch and the corner. One openly licensed photograph shows the front
 * (docs/provenance/landmark-references.json); which mapped side is the front is inferred
 * from the porch bulge. The other sides, the roof plan and all heights are guesses.
 * Carved panels, signs and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ngon, rect, sideWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch, spire } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";

export const SCHULICH_HEIGHT = { eave: 17.6, ridge: 26.5 } as const;

const WALL: Paint = stone("limestone", "#f6efdc", 0.1, 1.9);
const BASE: Paint = stone("rusticated", "#e0d6c0", 0.3, 1.8);
const TRIM: Paint = stone("smooth", "#f2ebdc", 0.3, 1.2);
const SHADE: Paint = { surface: "smooth", color: "#2a2a30", kind: KIND.bare };
const SLATE: Paint = { surface: "slate", color: "#8f7f78" };
/** The tower cone: warm grey-brown slate seen in the owner photo. */
const CONE: Paint = { surface: "smooth", color: "#9a5c4a", kind: KIND.bare };
const COPPER: Paint = { surface: "smooth", color: "#cfc4ac", kind: KIND.bare };
const VERDIGRIS: Paint = { surface: "smooth", color: "#7fb59b", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#4a4a48";
/** Grey stone for porch posts — not pale classical white. */
const TRIM_HEX = "#e8e0cc";
const PORCH_STONE = "#a8a090";

function facade(kit: Kit, wall: Wall, length: number): void {
  const count = Math.max(1, Math.floor(length / 4.3));
  const width = length / count;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    opening(kit, wall, u, 1.1, 3.7, 2.2, { lit: 0.45, frame: FRAME });
    opening(kit, wall, u, 5.4, 8.4, 2.3, { lit: 0.5, frame: FRAME });
    roundArch(kit, wall, u, 9.5, 12.4, 2.3, TRIM, { lit: 0.6, frame: FRAME });
    // A pair of small windows under the eave.
    for (const side of [-0.62, 0.62]) opening(kit, wall, u + side, 14.7, 16.7, 0.95, { lit: 0.35, frame: FRAME });
  }
  for (let i = 0; i <= count; i++) {
    const u = Math.min(length - 0.3, Math.max(0.3, i * width));
    kit.slab(wall, u - 0.28, u + 0.28, 9.3, 13.9, 0.24, TRIM);
  }
  kit.slab(wall, 0, length, 4.5, 4.85, 0.26, TRIM);
  kit.slab(wall, 0, length, 14.15, 14.45, 0.24, TRIM);
}

/** Rounded grey-stone porch with arched openings, standing in the mapped bulge. */
function porch(kit: Kit): void {
  const [s, d] = [-59.7, -127.5];
  // Two-tier rounded porch drums in grey stone.
  for (const [y0, y1, r, paint] of [[0.1, 4.4, 3.35, BASE], [4.4, 5.1, 3.4, TRIM], [5.1, 8.0, 3.15, WALL], [8.0, 8.7, 3.2, TRIM]] as const) {
    kit.prism(ngon(s, d, r, 22), y0, y1, paint, paint, paint);
  }
  // Thick grey-stone posts (not pale classical columns).
  for (let i = -2; i <= 2; i++) {
    const angle = i * 0.48;
    const [cs, cd] = [s + Math.cos(angle) * 2.85, d + Math.sin(angle) * 2.85];
    kit.column(cs, cd, 0.32, 0.2, 5.1, PORCH_STONE, 12, 0.12, 0.85);
  }
  const wall = sideWall(-59.65, 1);
  // Ground arched openings through the rounded porch.
  for (const du of [-2.4, 0, 2.4]) {
    opening(kit, wall, d + du, 0.6, 3.6, 1.7, { lit: 0.85, opening: "portal", surround: "#b8b0a0" });
    kit.halfDisc(wall, d + du, 3.6, 1.0, 0.12, TRIM, 8);
  }
  opening(kit, sideWall(-55.75, 1), d, 0.9, 3.8, 1.5, { lit: 0.9, opening: "portal" });
  // The three deep arches of the open gallery over the porch.
  for (const du of [-3.2, 0, 3.2]) {
    kit.panel(wall, d + du - 1.35, d + du + 1.35, 14.5, 15.9, 0.3, SHADE);
    kit.halfDisc(wall, d + du, 15.9, 1.55, 0.28, TRIM);
    kit.halfDisc(wall, d + du, 15.9, 1.35, 0.32, SHADE);
  }
  kit.slab(wall, d - 5, d + 5, 14.1, 14.5, 0.75, TRIM);
}

function roof(kit: Kit): void {
  const { eave, ridge } = SCHULICH_HEIGHT;
  kit.hipRoof(-81.2, -60.4, -140.2, -110.4, eave + 0.35, ridge - eave, SLATE);
  // Dormers on the front slope.
  for (const d of [-134.5, -116.5]) {
    kit.box(-64.5, -61.6, d - 2, d + 2, eave + 0.3, eave + 2.6, WALL);
    kit.box(-64.7, -61.4, d - 2.2, d + 2.2, eave + 2.6, eave + 2.95, SLATE);
    for (const du of [-1.2, 0, 1.2]) {
      kit.window(sideWall(-61.6, 1), d + du, eave + 0.8, eave + 2.3, 0.95, { lit: 0.5, surround: null, frame: FRAME });
    }
  }
  const turret = ngon(-68.5, -125.2, 1.8, 14);
  kit.prism(turret, eave, ridge + 3.2, WALL, DECK);
  kit.prism(ngon(-68.5, -125.2, 2.15, 14), ridge + 3.2, ridge + 3.55, VERDIGRIS, VERDIGRIS, VERDIGRIS);
  spire(kit, ngon(-68.5, -125.2, 2.05, 14), ridge + 3.55, ridge + 6.8, VERDIGRIS);
  for (const [s, d] of [[-72, -137], [-72, -114], [-79, -125]] as const) {
    kit.prism(rect(s - 0.8, s + 0.8, d - 0.6, d + 0.6), eave, ridge + 2.2, WALL, TRIM);
  }
}

export const schulich: Landmark = {
  name: "schulich",
  replaces: ["way/20168781"],
  build(kit) {
    kit.frame("schulich", [0.819, 0.574]);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/20168781")!);
    kit.datum = kit.ground([-55, -127.5]);
    const { eave } = SCHULICH_HEIGHT;
    // Above the porch the front runs straight on, without the mapped bulge.
    const upper = outline.filter(([s, d]) => !(s > -59.5 && d > -131 && d < -124));
    kit.walls(outline, "ground", 4.2, BASE);
    kit.cap(outline, 4.2, DECK);
    kit.solid(outline, "ground", 4.2);
    kit.walls(upper, 4.2, 4.6, BASE);
    kit.walls(upper, 4.6, eave, WALL);
    kit.cap(upper, eave, DECK);
    kit.solid(upper, 4.2, eave);
    eachWall(upper, (wall) => {
      kit.slab(wall, 0, wall.length, eave - 0.45, eave + 0.4, 0.4, COPPER);
      if (wall.length >= 4) facade(kit, wall, wall.length);
      if (wall.length >= 4) dentils(kit, wall, 0.3, wall.length - 0.3, eave - 0.85, TRIM, 1.2, 0.3, 0.3);
    });
    outlineQuoins(kit, upper, 5, eave - 1, TRIM, 5);
    porch(kit);
    // The round corner tower: a stout drum with a balcony ring under a tall conical roof.
    const pier = ngon(-59.9, -107.8, 3.5, 28);
    kit.prism(pier, "ground", 18.4, WALL, TRIM);
    kit.solid(pier, "ground", 18.4);
    kit.prism(ngon(-59.9, -107.8, 4.0, 28), 12.6, 13.3, TRIM, TRIM, TRIM);
    kit.prism(ngon(-59.9, -107.8, 4.2, 28), 18.4, 19.4, TRIM, TRIM, TRIM);
    kit.prism(ngon(-59.9, -107.8, 4.0, 28), 19.4, 20.0, WALL, TRIM, TRIM);
    spire(kit, ngon(-59.9, -107.8, 4.1, 28), 20.0, 27.0, CONE);
    // Balcony ring posts under the cornice.
    for (let i = 0; i < 14; i++) {
      const a = -1.5 + i * 0.23;
      kit.column(-59.9 + Math.cos(a) * 3.8, -107.8 + Math.sin(a) * 3.8, 0.2, 16.6, 18.4, TRIM_HEX, 6);
    }
    roof(kit);
  },
};
