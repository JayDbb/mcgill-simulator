/**
 * Samuel Bronfman Building / Desautels (FEAT-215.13), modelled by hand.
 *
 * Reference: owner-supplied street photos (private, not in the repo): a grey
 * board-formed concrete frame, deep-set square windows in a regular grid over
 * a tall dark ground storey, slender concrete piers framing a glazed entrance
 * with a flat lintel and shallow steps, and a glass shop bay beside it. The
 * convenience store in that photo is a glazed ground-floor bay of this
 * building, so it is modelled here and not as its own landmark. The red
 * branded gateway, crests, lettering and shop signs are left out.
 *
 * Plan: the OSM outline of way/20169169. The 25 m east edge faces Rue McTavish
 * and takes the entrance; the south-west edge is the Sherbrooke front; the
 * long north-west edge is the garden flank.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, onWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const BRONFMAN_HEIGHT = { ground: 5.2, storey: 4.0, storeys: 5, roof: 26 } as const;

const CONCRETE: Paint = stone("concrete", "#b3b5b3");
const PIER: Paint = stone("concrete", "#c3c5c2");
/** Bare (no snow ledge): the frame members are cheap and read as board-marked grey concrete. */
const BAND: Paint = { surface: "smooth", color: "#8f9391", kind: KIND.bare };
const PIERLIGHT: Paint = { surface: "smooth", color: "#c9ccca", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#8a8680" };
/** Dark perforated screen of the ground storey. */
const SCREEN: Paint = { surface: "smooth", color: "#3b3e41", kind: KIND.bare };
const FRAME = "#2f3438";
const STEP: Paint = stone("smooth", "#8f8b84");

type LongWall = Wall & { length: number };

/** The McTavish front is the 25 m edge that runs east of the building. */
const isMcTavishFace = (w: LongWall): boolean => w.length > 20 && w.length < 30 && w.out[0] > 0.3;
const isSherbrookeFace = (w: LongWall): boolean => w.length > 18 && w.origin[1]! < 120 && !isMcTavishFace(w);

/** A pier standing proud of a wall, from the ground to `top`. */
function pier(kit: Kit, wall: LongWall, u: number, half: number, depth: number, top: number, paint: Paint): void {
  const strip = ccw([
    onWall(wall, u - half, -0.05), onWall(wall, u + half, -0.05),
    onWall(wall, u + half, depth), onWall(wall, u - half, depth),
  ]);
  kit.prism(strip, "ground", top, paint);
  kit.solid(strip, "ground", top);
}

/** Upper storeys: a regular grid of deep-set square windows in concrete spandrels. */
function windowGrid(kit: Kit, wall: LongWall, from: number, to: number, piers = true): void {
  const { ground, storey, storeys } = BRONFMAN_HEIGHT;
  const count = Math.max(1, Math.round((to - from) / 3.4));
  const pitch = (to - from) / count;
  const top = ground + storeys * storey;
  for (let i = 0; i < count; i++) {
    const u = from + (i + 0.5) * pitch;
    for (let k = 0; k < storeys; k++) {
      const y0 = ground + k * storey + 1.0;
      opening(kit, wall, u, y0, y0 + 2.0, Math.min(2.9, pitch - 0.5), { lit: 0.3, frame: FRAME, surround: null });
    }
  }
  // Frame proud of the glass: pier strips between the windows and a spandrel band at each floor.
  for (let i = 0; piers && i <= count; i++) {
    const u = Math.min(to - 0.4, Math.max(from + 0.4, from + i * pitch));
    kit.slab(wall, u - 0.3, u + 0.3, ground, top, 0.75, PIERLIGHT);
  }
  for (let k = 0; k < storeys; k++) {
    const y = ground + k * storey;
    kit.slab(wall, from, to, Math.max(ground, y - 0.95), Math.min(top, y + 0.05 + (k === 0 ? 0.9 : 0.95)), 0.75, BAND);
  }
}

/** Ground storey: dark screen between broad piers, glass bays where `glass` says so. */
function groundStorey(kit: Kit, wall: LongWall, from: number, to: number, glass: boolean): void {
  const { ground } = BRONFMAN_HEIGHT;
  kit.panel(wall, from, to, 0.1, ground, 0.05, SCREEN);
  const count = Math.max(1, Math.round((to - from) / 8));
  const pitch = (to - from) / count;
  for (let i = 0; i <= count; i++) pier(kit, wall, from + i * pitch, 0.5, 0.8, ground + 0.3, PIER);
  if (glass) {
    for (let i = 0; i < count; i++) {
      const u = from + (i + 0.5) * pitch;
      kit.window(wall, u, 0.2, ground - 0.4, pitch - 1.6, { lit: 0.16, frame: FRAME, surround: null, opening: "pane" });
    }
  }
}

/** McTavish front: a screened ground storey, the glazed entrance between slender piers, and the shop bay. */
function mcTavishFront(kit: Kit, wall: LongWall): void {
  const { ground, roof } = BRONFMAN_HEIGHT;
  const doors = wall.length * 0.62;
  groundStorey(kit, wall, 0.5, wall.length - 0.5, false);
  // Glass shop bay: a lit glass box projecting from the near end.
  const box = ccw([onWall(wall, 0.3, 0), onWall(wall, 7.2, 0), onWall(wall, 7.2, 1.1), onWall(wall, 0.3, 1.1)]);
  kit.prism(box, "ground", ground - 0.5, { surface: "smooth", color: "#34393d", kind: KIND.bare });
  kit.solid(box, "ground", ground - 0.5);
  const face: Wall = { origin: onWall(wall, 0, 1.12), along: wall.along, out: wall.out };
  for (let i = 0; i < 3; i++) {
    kit.window(face, 1.5 + i * 2.2, 0.35, ground - 1.0, 1.9, { lit: 0.5, frame: FRAME, surround: null, opening: "pane" });
  }
  // Entrance: three glazed doors between slender piers, a flat lintel and steps.
  for (const du of [-2.2, 0, 2.2]) {
    opening(kit, wall, doors + du, 0.3, 3.2, 1.7, { lit: 0.35, frame: FRAME, surround: null, opening: "portal" });
  }
  kit.panel(wall, doors - 3.4, doors + 3.4, 3.3, ground - 0.2, 0.08, SCREEN);
  pier(kit, wall, doors - 3.5, 0.9, 1.0, ground + 4.0, PIER);
  for (const du of [-1.1, 1.1, 3.5]) pier(kit, wall, doors + du, 0.22, 1.0, ground + 4.0, PIER);
  kit.slab(wall, doors - 4.4, doors + 4.0, ground + 4.0, ground + 4.9, 1.4, BAND);
  for (let s = 0; s < 3; s++) kit.slab(wall, doors - 4.0, doors + 4.0, 0.0, 0.14 + s * 0.14, 3.0 - s * 0.7, STEP);
  windowGrid(kit, wall, 0.5, wall.length - 0.5);
  kit.slab(wall, 0, wall.length, roof - 0.5, roof + 0.2, 0.3, BAND);
}

export const bronfman: Landmark = {
  name: "bronfman",
  replaces: ["way/20169169"],
  build(kit) {
    kit.frame("bronfman");
    const building = kit.world.buildings.find((b) => b.id === "way/20169169");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { roof } = BRONFMAN_HEIGHT;
    kit.mass(outline, roof, CONCRETE, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      if (isMcTavishFace(wall)) {
        mcTavishFront(kit, wall);
        return;
      }
      const glass = isSherbrookeFace(wall) || wall.length > 30;
      groundStorey(kit, wall, 0.4, wall.length - 0.4, glass);
      windowGrid(kit, wall, 0.4, wall.length - 0.4, isSherbrookeFace(wall));
      kit.slab(wall, 0, wall.length, roof - 0.5, roof + 0.2, 0.3, BAND);
    });
    // Sherbrooke front canopy over the lobby glass.
    const front = eachFront(outline);
    if (front) {
      const mid = front.length / 2;
      kit.slab(front, mid - 5, mid + 5, BRONFMAN_HEIGHT.ground - 0.4, BRONFMAN_HEIGHT.ground + 0.2, 2.6, BAND);
    }
  },
};

function eachFront(outline: readonly (readonly [number, number])[]): LongWall | null {
  let found: LongWall | null = null;
  eachWall(outline, (w) => {
    if (isSherbrookeFace(w)) found = w;
  });
  return found;
}
