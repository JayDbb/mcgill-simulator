/**
 * The Macdonald Engineering Building (FEAT-201.3), modelled by hand: pale patchwork stone over a
 * banded tan lower storey, green window frames, a bracketed cornice, a balustraded
 * balcony over a heavy blocked doorway, tall gabled end pavilions and a steep slate roof.
 *
 * Plan: the OSM outline of way/20168784. The front faces the mapped curved steps
 * (way/143797202 and way/143797203). Openly licensed photographs show that front
 * (docs/provenance/landmark-references.json); the other sides, the roof plan and all
 * heights are guesses. The carved name, the arms over the door and the statue are left out.
 * The curved steps and their balustrade are left to the mapped stair treads.
 */
import { KIND } from "../facades/geometry.ts";
import { frontWall, rect, type Kit, type Paint, type Wall } from "./kit.ts";
import { cornerTurret, dentils } from "./ornament.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, groundAt, opening, roundArch } from "./stonework.ts";

export const MACDONALD_HEIGHT = { belt: 7.2, eave: 18, ridge: 24 } as const;
/** The front plane and the middle of the doorway along s. */
const FRONT = -87.45;
const DOOR = -170;

/** Pale stone laid in patches of grey and cream: the mottle gives each 1.5 m cell its own tone. */
// Lifted and widened like the Arts Building's ashlar (stone(surface, colour, weather, lift)): the photograph is a
// patchwork of grey and cream blocks, so each 1.5 m cell gets a strong tone of its own.
const WALL: Paint = { ...stone("greystone", "#ebe4d2", 1.9, 2), mottle: 3.4 };
const TAN: Paint = { ...stone("rusticated", "#e8dec6", 1.6, 1.6), mottle: 2.4 };
const TRIM: Paint = stone("smooth", "#cbc4b2");
const BAND: Paint = { surface: "smooth", color: "#cdbf9d" };
/** The red-painted door of the reference photograph (`macdonald-engineering-building--photo--*`), laid over the portal. */
const DOOR_PAINT: Paint = { surface: "smooth", color: "#8a2f2a", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#565149", kind: KIND.bare };
/** Dark grey slate, as in the reference photograph (an earlier version drew it as green copper). */
const SLATE: Paint = { surface: "slate", color: "#aeb4c4" };
const DECK: Paint = { surface: "flat" };
const FRAME = "#5f9884";

function facade(kit: Kit, wall: Wall, length: number): void {
  const count = Math.max(1, Math.floor(length / 3.1));
  const width = length / count;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    if (wall.origin[1] > FRONT - 0.5 && wall.out[1] > 0.9 && Math.abs(wall.origin[0] + wall.along[0] * u - DOOR) < 4.6) continue;
    for (const [y0, y1] of [[0.3, 1.5], [2.7, 5.6], [8.1, 10.9], [11.7, 13.7]] as const) {
      opening(kit, wall, u, y0, y1, 1.55, { lit: 0.4, frame: FRAME });
    }
    roundArch(kit, wall, u, 15, 16.5, 1.55, TRIM, { lit: 0.4, frame: FRAME });
    // Keystones over the lower windows and brackets under the high cornice.
    if (groundAt(kit, wall, u) < 5) kit.slab(wall, u - 0.2, u + 0.2, 5.65, 6.5, 0.22, TRIM);
    kit.slab(wall, u - width / 2 - 0.16, u - width / 2 + 0.16, 13.7, 14.55, 0.5, TRIM);
  }
  kit.slab(wall, 0, length, MACDONALD_HEIGHT.belt - 0.25, MACDONALD_HEIGHT.belt + 0.3, 0.34, BAND);
  kit.slab(wall, 0, length, 14.45, 14.85, 0.7, TRIM);
  for (let y = 2.2; y < MACDONALD_HEIGHT.belt - 0.5; y += 1.35) {
    if (Math.max(groundAt(kit, wall, 0), groundAt(kit, wall, length)) < y) kit.slab(wall, 0, length, y, y + 0.14, 0.07, BAND);
  }
}

/** The doorway between stacks of rounded blocks, and the balcony over it. */
function entrance(kit: Kit): void {
  const wall = frontWall(FRONT);
  kit.panel(wall, DOOR - 3.4, DOOR + 3.4, 0.2, 7.2, 0.1, TRIM);
  roundArch(kit, wall, DOOR, 1.3, 4.3, 2.4, SHADE, { lit: 0.9, opening: "portal" });
  kit.panel(wall, DOOR - 0.95, DOOR + 0.95, 1.3, 3.2, 0.2, DOOR_PAINT);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      kit.slab(wall, DOOR + side * 2.5 - 0.75, DOOR + side * 2.5 + 0.75, 0.6 + k * 0.86, 1.1 + k * 0.86, 0.55, TRIM);
    }
    kit.pediment(wall, DOOR + side * 2.5 - 0.9, DOOR + side * 2.5 + 0.9, 6.7, 0.9, 0.3, TRIM, TRIM, 0.2);
  }
  // The balcony: a slab on three scrolled corbels, ringed by a balustrade between two piers, over the doorway.
  kit.slab(wall, DOOR - 3.3, DOOR + 3.3, 8, 8.4, 1.5, TRIM);
  for (const du of [-2.4, 0, 2.4]) {
    kit.slab(wall, DOOR + du - 0.4, DOOR + du + 0.4, 6.9, 8, 1.2, TRIM);
    kit.slab(wall, DOOR + du - 0.28, DOOR + du + 0.28, 6.3, 6.9, 0.7, TRIM);
  }
  for (let u = DOOR - 2.8; u <= DOOR + 2.81; u += 0.4) kit.slab(wall, u - 0.08, u + 0.08, 8.4, 9.2, 1.4, TRIM, 1.2);
  kit.slab(wall, DOOR - 3.3, DOOR + 3.3, 9.2, 9.5, 1.5, TRIM, 1.1);
  for (const side of [-1, 1]) kit.slab(wall, DOOR + side * 3.3 - 0.25, DOOR + side * 3.3 + 0.25, 8.4, 9.9, 1.5, TRIM, 1);
  for (const du of [-2.7, 0, 2.7]) opening(kit, wall, DOOR + du, 8.4, 11.4, 1.7, { lit: 0.7, frame: FRAME });
  for (const du of [-2.7, 0, 2.7]) {
    opening(kit, wall, DOOR + du, 11.9, 13.6, 1.55, { lit: 0.4, frame: FRAME });
    roundArch(kit, wall, DOOR + du, 15, 16.5, 1.55, TRIM, { lit: 0.4, frame: FRAME });
  }
}

/** A tall gable end with an arched attic window and a finial, over one end pavilion. */
function pavilion(kit: Kit, s0: number, s1: number, back: number, front: number): void {
  const { eave, ridge } = MACDONALD_HEIGHT;
  kit.box(s0, s1, back, front, eave, eave + 1.4, WALL, DECK);
  kit.gableRoof(s0, s1, back, front - 0.4, eave + 1.4, ridge - eave + 0.6, SLATE, WALL);
  const wall = frontWall(front + 0.02);
  const mid = (s0 + s1) / 2;
  const half = (s1 - s0) / 2;
  kit.pediment(wall, s0 - 0.1, s1 + 0.1, eave + 1.4, ridge - eave + 1, 0.05, WALL, TRIM, 0.4);
  // The big half-round window fills the gable inside a heavy pale hood; stepped blocks and shoulder scrolls climb each slope.
  const span = Math.min(5, half * 0.95);
  kit.halfDisc(wall, mid, eave + 3.3, span / 2 + 0.85, 0.12, TRIM);
  roundArch(kit, wall, mid, eave + 1.6, eave + 3.3, span, TRIM, { lit: 0.25, frame: FRAME });
  kit.panel(wall, mid - 0.06, mid + 0.06, eave + 1.6, eave + 3.3 + span / 2, 0.2, SHADE);
  kit.panel(wall, mid - span / 2, mid + span / 2, eave + 2.6, eave + 2.75, 0.2, SHADE);
  const rise = ridge - eave + 1;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const y = eave + 2.1 + k * 1.15;
      const s = mid + side * (half * (1 - (y + 0.6 - (eave + 1.4)) / rise) + 0.1);
      kit.box(s - 0.3, s + 0.3, front - 0.4, front + 0.2, y, y + 0.7, TRIM);
    }
    kit.box(mid + side * (half + 0.15) - 0.55, mid + side * (half + 0.15) + 0.55, front - 0.5, front + 0.3, eave + 1.4, eave + 2.4, TRIM);
  }
  kit.box(mid - 0.35, mid + 0.35, front - 0.5, front + 0.3, ridge + 2.4, ridge + 3.7, TRIM);
  for (const s of [s0 + 0.4, s1 - 0.4]) kit.box(s - 0.4, s + 0.4, front - 0.6, front + 0.25, eave + 1.4, eave + 2.9, TRIM);
}

export const macdonald: Landmark = {
  name: "macdonald-engineering",
  replaces: ["way/20168784"],
  build(kit) {
    kit.frame("macdonald-engineering", [0.8192, 0.5736]);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/20168784")!);
    kit.datum = kit.ground([DOOR, FRONT]);
    const { belt, eave, ridge } = MACDONALD_HEIGHT;
    kit.walls(outline, "ground", belt, TAN);
    kit.walls(outline, belt, eave, WALL);
    kit.cap(outline, eave, DECK);
    kit.solid(outline, "ground", eave);
    eachWall(outline, (wall) => {
      kit.slab(wall, 0, wall.length, eave - 0.4, eave + 0.25, 0.4, TRIM);
      if (wall.length > 3) dentils(kit, wall, 0.3, wall.length - 0.3, eave - 0.85, TRIM, 0.55, 0.4, 0.35);
      if (wall.length >= 3.5) facade(kit, wall, wall.length);
    });
    entrance(kit);
    // Roofs over the front, the two flanks and the back.
    kit.hipRoof(-186, -154.2, -101, FRONT - 0.2, eave + 0.2, ridge - eave, SLATE);
    kit.hipRoof(-202.6, -188, -147.8, -111.4, eave + 0.2, ridge - eave - 1, SLATE);
    kit.hipRoof(-188, -156.2, -147.8, -133, eave + 0.2, ridge - eave - 1, SLATE);
    kit.hipRoof(-155.4, -143.4, -147.6, -111, eave + 0.2, ridge - eave - 1.5, SLATE);
    pavilion(kit, -196.8, -186.2, -110.8, -91.9);
    pavilion(kit, -153.8, -143.3, -110.8, -91.5);
    // Round corner turrets at the front corners of both pavilions, corbelled out above the belt course.
    for (const [ts, td] of [[-196.8, -91.9], [-143.3, -91.5]] as const) {
      cornerTurret(kit, [ts, td], 1.5, 9, eave + 1.8, WALL, SLATE, TRIM, ridge + 4.2, 12);
    }
    // Dormers along the front slope and the tall chimney.
    for (const s of [-180.5, -175, -165, -159.5]) {
      kit.box(s - 1, s + 1, -92, -88.6, eave + 0.2, eave + 2.4, WALL, null);
      kit.gableRoof(s - 1.25, s + 1.25, -92.6, -88.4, eave + 2.4, 1.4, SLATE, WALL);
      kit.window(frontWall(-88.6), s, eave + 0.7, eave + 2.2, 1.1, { lit: 0.45, surround: null, frame: FRAME });
    }
    kit.prism(rect(-170.8, -168.2, -97.5, -95.5), eave, ridge + 5, WALL);
    kit.box(-171.1, -167.9, -97.8, -95.2, ridge + 5, ridge + 5.5, TRIM);
  },
};
