/**
 * McConnell Hall (OSM way/28994378, 3905 Rue University), the longer brick residence beside Molson
 * Hall on the north-west edge of Forbes Field: a slab of 26.6 m with ribbon windows under pale
 * floor bands, a dark flat roof with stair and plant boxes stepping along it as in the aerial.
 *
 * Verified from the pack: the outline (six corners, 54 m long, bent where it follows the path) and
 * the 26.6 m height. Estimated from the aerial reference (local photos indexed in assets/README.md;
 * none is stored or used as a texture): the darker roof, the plant boxes and the ribbon-window
 * look that tells it from Molson Hall, plus a lighter buff brick and a cream stair shaft (approximate).
 * Signs and the ground-floor fit-out are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { eachWall } from "./stonework.ts";
import type { Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { entrance, floors, longestSide, parapet, PLANT, rotBox, startResidence } from "./residenceBlocks.ts";
import { brick } from "./weather.ts";

/** Lighter, orange-buff brick than Molson Hall's, with a cream stair shaft. */
const WALL: Paint = brick("#e6c277", 0.4, 0.6);
const SHAFT: Paint = { surface: "smooth", color: "#e1d9c6", kind: KIND.bare };
const SLOT: Paint = { surface: "smooth", color: "#39434d", kind: KIND.bare };
const ROOF: Paint = { surface: "smooth", color: "#a3a7ae" };
/** Where the entrance faces: the middle of Forbes Field, in world metres (approximate). */
const STADIUM: [number, number] = [-570, -745];
const HEIGHT = 26.6;

export const mcconnellHall: Landmark = {
  name: "mcconnell-hall",
  replaces: ["way/28994378"],
  build(kit) {
    const { outline, centre } = startResidence(kit, "mcconnell-hall", "way/28994378");
    kit.mass(outline, HEIGHT, WALL, ROOF);
    floors(kit, outline, { storeys: 8, floor: 3.15, sill: 1.2, high: 1.5, width: 1.5, bay: 3.6, lit: 0.18, ribbon: true });
    parapet(kit, outline, HEIGHT);
    entrance(kit, outline, kit.toFrame(STADIUM));
    // A cream stair shaft on the long face, a third of the way along, with a tall glazed slot: Molson Hall has none.
    eachWall(outline, (wall) => {
      if (wall.length < 50) return;
      const u = wall.length * 0.36;
      kit.slab(wall, u - 1.6, u + 1.6, 0.3, HEIGHT + 2.2, 0.9, SHAFT);
      kit.panel(wall, u - 0.5, u + 0.5, 1.2, HEIGHT + 1.2, 0.95, SLOT);
    });
    const { dir, length } = longestSide(outline);
    const at = (k: number): [number, number] => [centre[0] + dir[0] * k, centre[1] + dir[1] * k];
    kit.prism(rotBox(at(-length * 0.05), dir, 4.2, 2.6), HEIGHT, HEIGHT + 3.2, PLANT, ROOF);
    kit.prism(rotBox(at(length * 0.3), dir, 2.2, 1.8), HEIGHT, HEIGHT + 2.0, PLANT, ROOF);
    kit.prism(rotBox(at(-length * 0.33), dir, 2.0, 1.6), HEIGHT, HEIGHT + 1.7, PLANT, ROOF);
  },
};
