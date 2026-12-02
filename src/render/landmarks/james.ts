/**
 * The James Administration Building (FEAT-201.5), modelled by hand: a plain flat-roofed
 * block of grey ashlar in five rows of small-paned windows, paired window frames under
 * hoods, a bay of triple windows standing out over the door under a curved gable, and a
 * heavy parapet.
 *
 * Plan: the OSM outline of way/21340759. One openly licensed photograph shows the front
 * square on (docs/provenance/landmark-references.json); taking the south end of the
 * outline as that front, the other sides and all heights are guesses. The arms, the
 * name over the door, signs and the scaffold are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { carvedPanel, dentils, outlineQuoins } from "./ornament.ts";

export const JAMES_HEIGHT = { belt: 6.4, parapet: 22.6 } as const;
/** The two ends of the front, in an order that makes the wall face outward. */
const FRONT: readonly [P2, P2] = [[25.4, -297.7], [1.5, -287.1]];

// Cool grey ashlar (the header and the Commons photo), lifted so it stays pale next to the warm cream trim.
const WALL: Paint = stone("greystone", "#d6d8d4", 1, 1.12);
const BASE: Paint = stone("greystone", "#bcbeba", 1, 1.05);
const TRIM: Paint = stone("smooth", "#bfb9a9");
const GABLE: Paint = { surface: "smooth", color: "#a9aaa4", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#6c675c", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#c8ccc4";
const ROWS = [[0.5, 1.9], [3.2, 5.6], [7.6, 10.2], [11.4, 13.9], [15.2, 17.4], [19, 20.8]] as const;

function plain(kit: Kit, wall: Wall, length: number): void {
  const count = Math.max(1, Math.floor(length / 3.2));
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * length) / count;
    for (const [y0, y1] of ROWS) opening(kit, wall, u, y0, y1, 1.6, { lit: 0.35, frame: FRAME });
  }
}

function front(kit: Kit): void {
  const wall = edgeWall(FRONT[0], FRONT[1]);
  const length = wall.length;
  const mid = length / 2;
  const step = (length - 0.8) / 8;
  const column = (i: number): number => 0.4 + (i + 0.5) * step;
  for (let i = 0; i < 8; i++) {
    const u = column(i);
    ROWS.forEach(([y0, y1]) => {
      const central = i === 3 || i === 4;
      if (central) return;
      if (opening(kit, wall, u, y0, y1, 1.65, { lit: 0.4, frame: FRAME, surround: "#c9c4b4", hood: "flat" })) {
        kit.slab(wall, u - 1, u + 1, y0 - 0.2, y0, 0.22, TRIM);
      }
    });
  }
  // A tall stone frame with a hood round each pair of windows beside the middle.
  for (const first of [1, 5]) {
    const [u0, u1] = [column(first) - 1.15, column(first + 1) + 1.15];
    for (const u of [u0, (u0 + u1) / 2, u1]) kit.slab(wall, u - 0.2, u + 0.2, 7.2, 14.2, 0.24, TRIM);
    kit.slab(wall, u0 - 0.2, u1 + 0.2, 10.45, 11.15, 0.12, SHADE);
    kit.slab(wall, u0 - 0.35, u1 + 0.35, 14.2, 14.65, 0.55, TRIM);
  }
  // The bay over the door: two storeys of triple windows, corbelled out.
  const bay = ccw([onWall(wall, mid - 3.5, -0.1), onWall(wall, mid + 3.5, -0.1), onWall(wall, mid + 2.7, 1),
    onWall(wall, mid - 2.7, 1)]);
  kit.prism(bay, 6.2, 15.3, WALL, TRIM, SHADE);
  kit.solid(bay, 6.2, 15.3);
  const face: Wall = { ...wall, origin: onWall(wall, 0, 1) };
  for (const [y0, y1] of [[7.5, 10.6], [11.7, 14.2]] as const) {
    for (const du of [-1.55, 0, 1.55]) kit.window(face, mid + du, y0, y1, 1.3, { lit: 0.65, surround: null, frame: FRAME });
  }
  kit.slab(face, mid - 2.85, mid + 2.85, 6.2, 6.6, 0.35, TRIM);
  kit.slab(face, mid - 2.95, mid + 2.95, 14.7, 15.3, 0.35, TRIM);
  kit.halfDisc(face, mid, 15.3, 1.3, 0.02, TRIM, 10);
  // The curved gable over the middle bays: a stepped stone parapet capped by a round-headed gable
  // (the header's curved gable; it rises above the roof line so it breaks the skyline from the Lower Field).
  const top = JAMES_HEIGHT.parapet;
  kit.slab(wall, mid - 4.9, mid + 4.9, top - 0.2, top + 1.1, 0.65, WALL);
  kit.slab(wall, mid - 4.9, mid - 3.3, top + 1.1, top + 1.5, 0.75, TRIM);
  kit.slab(wall, mid + 3.3, mid + 4.9, top + 1.1, top + 1.5, 0.75, TRIM);
  kit.slab(wall, mid - 3.5, mid + 3.5, top + 1.1, top + 1.5, 0.45, WALL);
  const gable: Wall = { ...wall, origin: onWall(wall, 0, 0.66) };
  kit.halfDisc({ ...wall, origin: onWall(wall, 0, 0.5) }, mid, top + 1.5, 3.7, 0.0, TRIM, 8);
  kit.halfDisc(gable, mid, top + 1.5, 3.3, 0.0, GABLE, 8);
  kit.disc(gable, mid, top + 2.6, 0.75, 0.02, TRIM, 8);
  // A neutral carved panel (plain flutes, no emblem, arms or lettering) above the bay.
  carvedPanel(kit, wall, mid, 17, 20.9, 6, TRIM);
  // Projecting entrance porch (crest and lettering left off).
  const porch = ccw([
    onWall(wall, mid - 3.2, 0.05),
    onWall(wall, mid + 3.2, 0.05),
    onWall(wall, mid + 2.6, 2.4),
    onWall(wall, mid - 2.6, 2.4),
  ]);
  kit.prism(porch, 0.05, 5.1, BASE, TRIM, SHADE);
  kit.solid(porch, 0.05, 5.1);
  kit.slab(wall, mid - 3.4, mid + 3.4, 4.85, 5.35, 2.55, TRIM);
  kit.halfDisc({ ...wall, origin: onWall(wall, 0, 2.4) }, mid, 5.35, 1.1, 0.05, TRIM, 10);
  opening(kit, { ...wall, origin: onWall(wall, 0, 2.35) }, mid, 0.35, 3.7, 2.2, { lit: 0.95, opening: "portal" });
  const evergreen: Paint = { surface: "flat", color: "#3a5c34", kind: KIND.bare };
  for (const side of [-1, 1] as const) {
    kit.disc(face, mid + side * 1.35, 5.9, 0.62, -0.25, TRIM, 12);
    const pier = ccw([onWall(wall, mid + side * 1.9, 0), onWall(wall, mid + side * 5, 0),
      onWall(wall, mid + side * 5, 0.8), onWall(wall, mid + side * 1.9, 0.8)]);
    kit.mass(pier, 4.7, BASE, TRIM);
    opening(kit, { ...wall, origin: onWall(wall, 0, 0.8) }, mid + side * 3.4, 0.9, 3.7, 1.5, { lit: 0.5, frame: FRAME });
    // Manicured planter with a conical evergreen beside the porch (no signs).
    const pot = onWall(wall, mid + side * 6.2, 3.2);
    kit.box(pot[0] - 0.55, pot[0] + 0.55, pot[1] - 0.55, pot[1] + 0.55, 0.05, 0.7, SHADE, SHADE);
    for (const [r, y0, y1] of [[0.42, 0.7, 1.6], [0.28, 1.6, 2.3], [0.14, 2.3, 2.9]] as const) {
      kit.box(pot[0] - r, pot[0] + r, pot[1] - r, pot[1] + r, y0, y1, evergreen, evergreen);
    }
  }
}

export const james: Landmark = {
  name: "james-administration",
  replaces: ["way/21340759"],
  build(kit) {
    kit.frame("james-administration", [0.843, -0.538]);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/21340759")!);
    kit.datum = kit.ground([13.5, -291]);
    const { belt, parapet } = JAMES_HEIGHT;
    kit.walls(outline, "ground", belt, BASE);
    kit.walls(outline, belt, parapet, WALL);
    kit.cap(outline, parapet - 0.5, DECK);
    kit.solid(outline, "ground", parapet - 0.5);
    eachWall(outline, (wall) => {
      // Rusticated base courses.
      for (const y of [1.1, 2.3, 3.5, 4.7]) kit.slab(wall, 0, wall.length, y, y + 0.12, 0.12, SHADE);
      kit.slab(wall, 0, wall.length, belt - 0.2, belt + 0.2, 0.28, TRIM);
      kit.slab(wall, 0, wall.length, parapet - 1.3, parapet - 0.85, 0.5, TRIM);
      if (wall.length > 3) dentils(kit, wall, 0.3, wall.length - 0.3, parapet - 1.7, TRIM, 1.0, 0.55, 0.35);
      for (const y of [2.55, 6.65, 10.85, 14.7, 18.4]) kit.slab(wall, 0, wall.length, y, y + 0.25, 0.18, TRIM);
      kit.slab(wall, 0, wall.length, parapet - 0.25, parapet + 0.1, 0.25, TRIM);
      // The front is drawn as one wall of its own.
      const onFront = wall.out[1] > 0.8 && wall.origin[1] < -286;
      if (wall.length >= 3.5 && !onFront) plain(kit, wall, wall.length);
    });
    outlineQuoins(kit, outline, 1, parapet - 2, TRIM, 8);
    front(kit);
  },
};
