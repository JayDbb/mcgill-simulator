/**
 * The McLennan and Redpath library complex (FEAT-102.5), modelled by hand: a concrete
 * tower of deep horizontal bands and fins beside a low limestone wing with long window
 * groups and a copper edge.
 *
 * Plans are the OSM outlines of way/19912993 and way/20168923. The look of each is read by
 * eye from openly licensed photographs (docs/provenance/landmark-references.json) that show
 * only some sides; the same treatment is repeated on the others, so most of this is a guess,
 * as are the heights, storey counts and entrances. Banners and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { bays, edgeWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";

export const LIBRARY_HEIGHT = { lobby: 7, storey: 3.7, storeys: 6, tower: 30.3, low: 12.4 } as const;

const CONCRETE: Paint = { surface: "concrete", color: "#c4bcae" };
const BAND: Paint = { surface: "concrete", color: "#e6ddcc" };
const PIER: Paint = { surface: "concrete", color: "#d2c9b9" };
const RECESS: Paint = { surface: "concrete", color: "#4c4b4a" };
const LIMESTONE: Paint = { surface: "greystone", color: "#eee4cf" };
const COPPER: Paint = { surface: "copper", kind: KIND.bare };
const CANOPY: Paint = { surface: "smooth", color: "#2c2824", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#777168";

const groundAt = (kit: Kit, wall: Wall, u: number): number =>
  kit.ground([wall.origin[0] + wall.along[0] * u, wall.origin[1] + wall.along[1] * u]);

/** Ribbons of windows between projecting concrete spandrels and full-height fins. */
function brutalist(kit: Kit, wall: Wall, length: number): void {
  const { lobby, storey, storeys, tower } = LIBRARY_HEIGHT;
  const top = lobby + storey * storeys;
  const bay = bays(0.3, length - 0.3, 1.85);
  for (const u of bay) {
    // Two tall glazed storeys at the base.
    for (const [y0, y1] of [[0.6, 3], [3.8, lobby - 0.7]] as const) {
      if (groundAt(kit, wall, u) < y0 - 0.2) kit.window(wall, u, y0, y1, 1.65, { lit: 0.7, surround: null, frame: FRAME });
    }
    for (let k = 0; k < storeys; k++) {
      const y = lobby + k * storey;
      if (groundAt(kit, wall, u) < y) kit.window(wall, u, y + 1.7, y + storey - 0.25, 1.7, { lit: 0.38, surround: null, frame: FRAME });
    }
  }
  for (let k = 0; k <= storeys; k++) kit.slab(wall, 0, length, lobby + k * storey, lobby + k * storey + 1.35, 0.55, BAND);
  kit.slab(wall, 0, length, top + 1.35, tower, 0.2, CONCRETE);
  const piers = Math.max(1, Math.round(length / 7.4));
  for (let i = 0; i <= piers; i++) {
    const u = Math.min(length - 0.45, Math.max(0.45, (length * i) / piers));
    kit.slab(wall, u - 0.42, u + 0.42, Math.min(lobby - 1, groundAt(kit, wall, u) - 0.3), tower + 0.4, 0.8, PIER);
  }
  kit.slab(wall, 0, length, lobby - 0.55, lobby, 1.1, BAND);
}

/** Two and three storeys of long mullioned window groups under a copper edge. */
function lowWing(kit: Kit, wall: Wall, length: number): void {
  const top = LIBRARY_HEIGHT.low;
  for (const centre of bays(0.4, length - 0.4, 5.2)) {
    for (const y of [0.8, 4.7, 8.6]) {
      if (groundAt(kit, wall, centre) > y - 0.2) continue;
      for (const offset of [-1.5, -0.5, 0.5, 1.5]) {
        kit.window(wall, centre + offset, y, y + 2.7, 0.92, { lit: 0.5, surround: null, frame: FRAME });
      }
      kit.slab(wall, centre - 2.15, centre + 2.15, y - 0.2, y, 0.28, LIMESTONE);
    }
  }
  kit.slab(wall, 0, length, 4, 4.3, 0.3, CANOPY);
  kit.slab(wall, 0, length, top - 0.35, top + 0.35, 0.32, COPPER);
}

export const libraries: Landmark = {
  name: "libraries",
  replaces: ["way/19912993", "way/20168923"],
  build(kit) {
    kit.frame("libraries");
    const find = (id: string) => kit.world.buildings.find((building) => building.id === id)!;

    // McLennan: heights run from the ground along its western side.
    kit.datum = 0;
    const mclennan = kit.outline(find("way/19912993"));
    kit.datum = kit.ground([-60, 47]);
    const { tower, low } = LIBRARY_HEIGHT;
    kit.mass(mclennan, tower, RECESS, DECK);
    mclennan.forEach((a, i) => {
      const wall = edgeWall(a, mclennan[(i + 1) % mclennan.length]!);
      if (wall.length >= 3) brutalist(kit, wall, wall.length);
      else kit.panel(wall, 0, wall.length, kit.ground(a) - 0.4, tower, 0.12, PIER);
    });
    // A plain plant room set back on the roof.
    kit.box(-48, -14, 50, 66, tower, tower + 2.6, CONCRETE, DECK);

    const redpath: P2[] = kit.outline(find("way/20168923"));
    kit.datum = 0;
    kit.datum = kit.ground([-100, -2]);
    kit.mass(redpath, low, LIMESTONE, DECK);
    redpath.forEach((a, i) => {
      const wall = edgeWall(a, redpath[(i + 1) % redpath.length]!);
      if (wall.length >= 4) lowWing(kit, wall, wall.length);
    });
  },
};
