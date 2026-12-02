/**
 * The Macdonald-Harrington Building (815 Sherbrooke West), modelled by hand: one pale grey-white
 * stone over a rusticated base with round-headed windows, two storeys of tall windows in stone
 * frames, two round-headed upper storeys under a heavy bracketed cornice, a steep dark roof with
 * large copper dormers, a round corner tower rising to a belfry and spire, and a carved doorway
 * between two piers with lions.
 *
 * Verified from the pack: the outline of way/20168782 (the frame is the same as the other
 * Sherbrooke landmarks), the height 29.2 m, and the door's place: the mapped steps way/1218393585
 * climb the south wall at s = -116. Approximated from one reference photograph (assets/README.md,
 * kept local only): the window rhythm and storey heights, the corner tower on the east corner, the
 * roof (the photograph shows only a cornice and dormers), the carved doorway and the lion piers.
 * The photograph's stone is a pale grey-white (review 9; an earlier pass read it warm tan); the chatbot-made file name was checked against the OSM
 * names and it is this building, not the Engineering Building. Carved arms, lettering and the
 * lions' detail are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { frontWall, ngon, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { carvedPanel, dentils } from "./ornament.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, spire } from "./stonework.ts";
import { framed, headed } from "./thrift.ts";

export const HARRINGTON_HEIGHT = { base: 5.2, eave: 26.2, ridge: 29.4 } as const;
/** The door: its plane and middle along s, from the mapped steps. */
const FRONT = -107.6;
const DOOR = -116;

// One pale grey-white stone over the whole facade, base included (review 9: the photograph is a single tone, lifted
// and mottled like arts.ts; the rusticated base is the same stone, not a darker grey).
const WALL: Paint = { ...stone("smooth", "#c8cac9", 1.2, 1.45), mottle: 0.4 };
const BASE: Paint = { ...stone("rusticated", "#c8cac9", 1.2, 1.45), mottle: 0.3 };
const TRIM: Paint = stone("smooth", "#d2d4d3", 1, 1.35);
const SHADE: Paint = { surface: "smooth", color: "#3a3631", kind: KIND.bare };
const ROOF: Paint = { surface: "slate", color: "#aeb2c0" };
const COPPER: Paint = { surface: "copper", color: "#c0773f", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#44403a";

function facade(kit: Kit, wall: Wall, length: number): void {
  // The north and west walls are hidden behind the wings and the neighbours: windows and the cornice only.
  const rear = wall.out[0] < 0.3 && wall.out[1] < 0.3;
  const { base, eave } = HARRINGTON_HEIGHT;
  const count = Math.max(1, Math.floor(length / 3.5));
  const width = length / count;
  const door = (u: number): boolean => wall.out[1] > 0.9 && Math.abs(wall.origin[1] - FRONT) < 0.6 && Math.abs(wall.origin[0] + wall.along[0] * u - DOOR) < 3.4;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    const lowDoor = door(u);
    if (!lowDoor) headed(kit, wall, u, 1, 3.9, 1.5, TRIM, { lit: 0.4, frame: FRAME });
    for (const [y0, y1] of [[6.5, 9.9], [11.3, 14.7]] as const) {
      // The doorway's frame rises past the first of these.
      if (lowDoor && y0 < 11) continue;
      framed(kit, wall, u, y0, y1, 1.75, TRIM, { lit: 0.4, frame: FRAME });
      if (!rear) kit.panel(wall, u - 1.15, u + 1.15, y1 + 0.2, y1 + 0.5, 0.12, TRIM);
    }
    // The two upper storeys have round heads under a stone hood (photograph).
    headed(kit, wall, u, 16.1, 19.1, 1.75, TRIM, { lit: 0.4, frame: FRAME }, 4);
    headed(kit, wall, u, 20.9, 24, 1.75, TRIM, { lit: 0.4, frame: FRAME }, 4);
    // Brackets under the cornice, two to a bay.
    if (!rear) for (const du of [-width * 0.25, width * 0.25]) kit.panel(wall, u + du - 0.25, u + du + 0.25, eave - 2.4, eave - 0.45, 0.7, TRIM);
  }
  kit.slab(wall, 0, length, base - 0.1, base + 0.3, 0.32, TRIM);
  kit.slab(wall, 0, length, 20.2, 20.5, 0.22, TRIM);
  if (!rear) {
    kit.slab(wall, 0, length, 15.5, 15.7, 0.12, TRIM);
    kit.slab(wall, 0, length, 10.7, 10.9, 0.12, TRIM);
  }
  // A heavy carved cornice: a frieze, the great overhanging slab and its dentils.
  kit.slab(wall, 0, length, eave - 0.5, eave + 0.55, 1.5, TRIM);
  kit.slab(wall, 0, length, eave - 1.45, eave - 0.5, 0.5, TRIM);
  if (!rear) dentils(kit, wall, 0.2, length - 0.2, eave - 1.0, TRIM, 1.2, 0.4, 0.75);
}

/** A steep truncated roof over a rectangle: four sloping sides and a flat top. */
function mansard(kit: Kit, s0: number, s1: number, d0: number, d1: number, y: number, rise: number, inset: number): void {
  const [a, b, c, e] = [[s0, d0], [s1, d0], [s1, d1], [s0, d1]] as const;
  const top = [[s0 + inset, d0 + inset], [s1 - inset, d0 + inset], [s1 - inset, d1 - inset], [s0 + inset, d1 - inset]] as const;
  const at = (p: P2, h: number): [number, number, number] => [p[0], h, p[1]];
  const sides: [P2, P2, number, number][] = [[a, b, 0, -1], [b, c, 1, 0], [c, e, 0, 1], [e, a, -1, 0]];
  sides.forEach(([p, q, ns, nd], i) => {
    kit.quad([at(p, y), at(q, y), at(top[(i + 1) % 4]!, y + rise), at(top[i]!, y + rise)], [ns, 0.7, nd], ROOF);
  });
  kit.cap(top.map((p) => [...p] as unknown as P2), y + rise, DECK);
}

/** A dormer in the south face of a mansard, with a pediment head and a small window. */
function dormer(kit: Kit, s: number, d: number, y: number, paint: Paint): void {
  kit.box(s - 1.15, s + 1.15, d - 2.4, d, y, y + 3, paint, null);
  kit.gableRoof(s - 1.45, s + 1.45, d - 2.6, d + 0.2, y + 3, 1.6, paint, paint);
  kit.window(frontWall(d), s, y + 0.4, y + 2.7, 1.2, { lit: 0.45, surround: "#d9d6cd", frame: FRAME });
}

/** The carved doorway on two piers, with a lion on each gate pier. */
function entrance(kit: Kit): void {
  const wall = frontWall(FRONT);
  kit.panel(wall, DOOR - 3.1, DOOR + 3.1, 0.2, 11.6, 0.1, TRIM);
  headed(kit, wall, DOOR, 0.3, 4.2, 2.3, SHADE, { lit: 0.9, opening: "portal", frame: FRAME }, 8);
  kit.halfDisc(wall, DOOR, 4.2, 2.1, 0.14, TRIM);
  // Carved pilasters and an arch moulding, an entablature and a panel in the storey above.
  for (const side of [-1, 1]) {
    kit.slab(wall, DOOR + side * 2.5 - 0.45, DOOR + side * 2.5 + 0.45, 0.2, 8, 0.5, TRIM);
    kit.slab(wall, DOOR + side * 2.5 - 0.6, DOOR + side * 2.5 + 0.6, 8, 8.3, 0.62, TRIM);
  }
  kit.slab(wall, DOOR - 3.2, DOOR + 3.2, 8.3, 9, 0.8, TRIM);
  dentils(kit, wall, DOOR - 3.1, DOOR + 3.1, 8, TRIM, 0.45, 0.28, 0.8);
  carvedPanel(kit, wall, DOOR, 9.3, 11.3, 4, TRIM);
  // The piers at the head of the steps, and the lions crouching on them.
  for (const side of [-1, 1]) {
    const s = DOOR + side * 2.9;
    kit.box(s - 0.7, s + 0.7, FRONT + 1.4, FRONT + 2.8, "ground", 3.2, BASE, TRIM);
    kit.box(s - 0.85, s + 0.85, FRONT + 1.25, FRONT + 2.95, 3.2, 3.55, TRIM);
    // The lion: a crouching body, a raised chest and a head looking out over the steps.
    kit.box(s - 0.45, s + 0.45, FRONT + 1.5, FRONT + 2.7, 3.55, 4.25, TRIM);
    kit.box(s - 0.4, s + 0.4, FRONT + 2.3, FRONT + 2.9, 4.25, 5.1, TRIM);
    kit.box(s - 0.3, s + 0.3, FRONT + 2.6, FRONT + 3.2, 4.6, 5.2, TRIM);
  }
}

/** The round tower on the corner where the south wall meets the east side. */
function tower(kit: Kit): void {
  const { eave } = HARRINGTON_HEIGHT;
  const [s, d, r] = [-107.2, -110.4, 3.6];
  const drum = ngon(s, d, r, 20);
  kit.prism(drum, "ground", eave, WALL, DECK);
  kit.solid(drum, "ground", eave);
  kit.prism(ngon(s, d, r + 0.1, 20), "ground", HARRINGTON_HEIGHT.base, BASE, BASE);
  kit.prism(ngon(s, d, r + 0.18, 20), HARRINGTON_HEIGHT.base - 0.1, HARRINGTON_HEIGHT.base + 0.3, TRIM, TRIM, TRIM);
  kit.prism(ngon(s, d, r + 0.7, 20), eave - 0.5, eave + 0.3, TRIM, TRIM, TRIM);
  // Windows up the bay, on the faces that look out (south and east): two plain storeys, then round heads.
  eachWall(drum, (wall, i) => {
    if (i % 2 || wall.out[0] < -0.3 || wall.out[1] < -0.3) return;
    for (const [y0, y1] of [[6.5, 9.9], [11.3, 14.7]] as const) framed(kit, wall, wall.length / 2, y0, y1, 0.75, TRIM, { lit: 0.4, frame: FRAME });
    headed(kit, wall, wall.length / 2, 16.1, 19.1, 0.75, TRIM, { lit: 0.4, frame: FRAME }, 3);
    headed(kit, wall, wall.length / 2, 20.9, 24, 0.75, TRIM, { lit: 0.4, frame: FRAME }, 3);
  });
  // The bay rises above the cornice as a belfry stage under a tall copper-grey spire, so the corner reads from afar.
  kit.prism(ngon(s, d, r - 0.2, 20), eave + 0.3, eave + 3.4, WALL, DECK);
  kit.prism(ngon(s, d, r + 0.3, 20), eave + 3.2, eave + 3.7, TRIM, TRIM, TRIM);
  spire(kit, ngon(s, d, r + 0.4, 20), eave + 3.6, eave + 10.2, ROOF);
}

export const harrington: Landmark = {
  name: "macdonald-harrington",
  replaces: ["way/20168782"],
  build(kit) {
    kit.frame("macdonald-harrington", [0.8192, 0.5736]);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/20168782")!);
    kit.datum = kit.ground([DOOR, FRONT + 1]);
    const { base, eave, ridge } = HARRINGTON_HEIGHT;
    kit.walls(outline, "ground", base, BASE);
    kit.walls(outline, base, eave, WALL);
    kit.cap(outline, eave, DECK);
    kit.solid(outline, "ground", eave);
    eachWall(outline, (wall) => {
      if (wall.length >= 3.5) facade(kit, wall, wall.length);
    });
    entrance(kit);
    tower(kit);
    // Two steep roofs, with copper dormers along the south slope of the main one.
    mansard(kit, -126.4, -103.2, -147.2, -108.5, eave + 0.2, ridge - eave - 0.2, 2.4);
    mansard(kit, -150, -127.2, -147.2, -127.5, eave + 0.2, ridge - eave - 0.2, 2.4);
    for (const s of [-124, -119.5, -114, -109.5]) dormer(kit, s, -108.9, eave + 0.2, COPPER);
    for (const s of [-147, -142, -137, -132]) dormer(kit, s, -128, eave + 0.2, COPPER);
  },
};
