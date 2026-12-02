/**
 * Molson Hall (OSM way/28994377, 3915 Rue University), the taller brick residence at the north-west
 * corner of Forbes Field: a long slab, eight storeys of paired windows over pale floor bands, a flat
 * pale-grey roof with a stair penthouse and plant boxes.
 *
 * Verified from the pack: the outline (a skewed slab, 37 m by 14 m) and the 25.4 m height. Estimated
 * from the aerial reference (local photos indexed in assets/README.md; none is stored or used as a
 * texture): the roof colour, the penthouse and plant positions, the brick colour and the window
 * rhythm. The entrance (on the wall nearest the field) is a generic canopy and two glazed doors.
 */
import { KIND } from "../facades/geometry.ts";
import type { Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { entrance, floors, longestSide, parapet, PLANT, rotBox, startResidence } from "./residenceBlocks.ts";
import { brick } from "./weather.ts";

const WALL: Paint = brick("#a5705a", 0.8, 0.9);
const ROOF: Paint = { surface: "smooth", color: "#cfd2d6" };
/** Where the entrance faces: the middle of Forbes Field, in world metres (approximate). */
const STADIUM: [number, number] = [-570, -745];
const HEIGHT = 25.4;

export const molsonHall: Landmark = {
  name: "molson-hall",
  replaces: ["way/28994377"],
  build(kit) {
    const { outline, centre } = startResidence(kit, "molson-hall", "way/28994377");
    kit.mass(outline, HEIGHT, WALL, ROOF);
    floors(kit, outline, { storeys: 8, floor: 3.05, sill: 1.1, high: 1.7, width: 0.95, bay: 3.9, lit: 0.18, pairs: true });
    parapet(kit, outline, HEIGHT);
    entrance(kit, outline, kit.toFrame(STADIUM));
    // Roof plant: a stair penthouse near the middle of the slab and two vent boxes towards the ends.
    const { dir, length } = longestSide(outline);
    const at = (k: number): [number, number] => [centre[0] + dir[0] * k, centre[1] + dir[1] * k];
    kit.prism(rotBox(at(-length * 0.1), dir, 3.4, 2.4), HEIGHT, HEIGHT + 3.1, PLANT, ROOF);
    kit.prism(rotBox(at(length * 0.28), dir, 1.6, 1.3), HEIGHT, HEIGHT + 1.6, PLANT, ROOF);
    kit.prism(rotBox(at(-length * 0.32), dir, 1.4, 1.2), HEIGHT, HEIGHT + 1.4, { surface: "smooth", color: "#8c8f96", kind: KIND.bare }, ROOF);
  },
};
