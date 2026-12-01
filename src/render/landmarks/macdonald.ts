/**
 * The Macdonald Engineering Building (FEAT-201.3), modelled by hand: grey stone over a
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
import type { Landmark } from "./landmark.ts";
import { eachWall, groundAt, opening, roundArch } from "./stonework.ts";

export const MACDONALD_HEIGHT = { belt: 7.2, eave: 18, ridge: 24 } as const;
/** The front plane and the middle of the doorway along s. */
const FRONT = -87.45;
const DOOR = -170;

const WALL: Paint = { surface: "greystone", color: "#e9e5da" };
const TAN: Paint = { surface: "rusticated", color: "#f4dcab" };
const TRIM: Paint = { surface: "smooth", color: "#cbc4b2" };
const BAND: Paint = { surface: "smooth", color: "#c7ad7c" };
const SHADE: Paint = { surface: "smooth", color: "#565149", kind: KIND.bare };
const SLATE: Paint = { surface: "slate", color: "#cfd2dc" };
const DECK: Paint = { surface: "flat" };
const FRAME = "#5f9884";

function facade(kit: Kit, wall: Wall, length: number): void {
  const count = Math.max(1, Math.floor(length / 3.1));
  const width = length / count;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    if (wall.origin[1] > FRONT - 0.5 && wall.out[1] > 0.9 && Math.abs(wall.origin[0] + wall.along[0] * u - DOOR) < 4.6) continue;
    for (const [y0, y1] of [[0.3, 1.5], [2.7, 5.6], [8.1, 10.9], [11.7, 13.7], [15, 17.1]] as const) {
      opening(kit, wall, u, y0, y1, 1.55, { lit: 0.4, frame: FRAME });
    }
    // Keystones over the lower windows and brackets under the high cornice.
    if (groundAt(kit, wall, u) < 5) kit.slab(wall, u - 0.2, u + 0.2, 5.65, 6.5, 0.22, TRIM);
    kit.slab(wall, u - width / 2 - 0.16, u - width / 2 + 0.16, 13.7, 14.55, 0.5, TRIM);
  }
  kit.slab(wall, 0, length, MACDONALD_HEIGHT.belt - 0.25, MACDONALD_HEIGHT.belt + 0.3, 0.34, BAND);
  kit.slab(wall, 0, length, 14.45, 14.85, 0.7, TRIM);
  for (let y = 2.2; y < MACDONALD_HEIGHT.belt - 0.5; y += 0.9) {
    if (Math.max(groundAt(kit, wall, 0), groundAt(kit, wall, length)) < y) kit.slab(wall, 0, length, y, y + 0.14, 0.07, BAND);
  }
}

/** The doorway between stacks of rounded blocks, and the balcony over it. */
function entrance(kit: Kit): void {
  const wall = frontWall(FRONT);
  kit.panel(wall, DOOR - 3.4, DOOR + 3.4, 0.2, 7.2, 0.1, TRIM);
  roundArch(kit, wall, DOOR, 1.3, 4.3, 2.4, SHADE, { lit: 0.9, opening: "portal" });
  for (const side of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      kit.slab(wall, DOOR + side * 2.5 - 0.75, DOOR + side * 2.5 + 0.75, 0.6 + k * 0.86, 1.1 + k * 0.86, 0.55, TRIM);
    }
    kit.pediment(wall, DOOR + side * 2.5 - 0.9, DOOR + side * 2.5 + 0.9, 6.7, 0.9, 0.3, TRIM, TRIM, 0.2);
  }
  // The balcony: a slab on four brackets, with balusters and a rail.
  kit.slab(wall, DOOR - 4, DOOR + 4, 8, 8.35, 1.5, TRIM);
  for (const du of [-3.4, -1.2, 1.2, 3.4]) kit.slab(wall, DOOR + du - 0.22, DOOR + du + 0.22, 7.25, 8, 1.1, SHADE);
  for (let u = DOOR - 3.75; u <= DOOR + 3.76; u += 0.5) kit.slab(wall, u - 0.1, u + 0.1, 8.35, 9.25, 1.4, TRIM, 1.2);
  kit.slab(wall, DOOR - 4, DOOR + 4, 9.25, 9.5, 1.5, TRIM, 1.15);
  for (const du of [-2.7, 0, 2.7]) opening(kit, wall, DOOR + du, 8.4, 11.4, 1.7, { lit: 0.7, frame: FRAME });
  for (const du of [-2.7, 0, 2.7]) {
    for (const [y0, y1] of [[11.9, 13.6], [15, 17.1]] as const) opening(kit, wall, DOOR + du, y0, y1, 1.55, { lit: 0.4, frame: FRAME });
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
  roundArch(kit, wall, mid, eave + 1.7, eave + 3.2, Math.min(2.6, half), TRIM, { lit: 0.6, frame: FRAME });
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
