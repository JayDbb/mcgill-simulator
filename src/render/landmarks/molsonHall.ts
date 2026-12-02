/**
 * Molson Hall (OSM way/28994377, 3915 Rue University), the taller brick residence at the north-west
 * corner of Forbes Field: a long slab, eight storeys of paired windows over pale floor bands, a flat
 * pale-grey roof with a stair penthouse and plant boxes.
 *
 * Verified from the pack: the outline (a skewed slab, 37 m by 14 m) and the 25.4 m height. Estimated
 * from the aerial reference (local photos indexed in assets/README.md; none is stored or used as a
 * texture): the roof colour, the penthouse and plant positions, the brick colour and the window
 * rhythm. The entrance (on the wall nearest the field) is a generic canopy and two glazed doors. The darker
 * brick, the pale corner strips and the end gables are there to tell it from McConnell Hall (approximate).
 */
import { KIND } from "../facades/geometry.ts";
import type { Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { entrance, floors, longestSide, parapet, PARAPET, PLANT, rotBox, startResidence } from "./residenceBlocks.ts";
import { eachWall } from "./stonework.ts";
import { brick } from "./weather.ts";

/** Darker, browner brick than McConnell Hall's, with pale stone corner strips. */
const WALL: Paint = brick("#8c4a3b", 0.7, 0.8);
const QUOIN: Paint = { surface: "smooth", color: "#d6d0c2", kind: KIND.bare };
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
    floors(kit, outline, { storeys: 8, floor: 3.05, sill: 1.1, high: 1.7, width: 0.95, bay: 4.2, lit: 0.18, pairs: true });
    parapet(kit, outline, HEIGHT);
    // What McConnell Hall lacks: pale stone corner strips on the main faces and a brick gable crowning each short end.
    eachWall(outline, (wall) => {
      if (wall.length >= 20) {
        kit.panel(wall, 0.1, 0.75, 0.3, HEIGHT - 0.2, 0.09, QUOIN);
        kit.panel(wall, wall.length - 0.75, wall.length - 0.1, 0.3, HEIGHT - 0.2, 0.09, QUOIN);
      } else if (wall.length >= 10) {
        kit.pediment(wall, 1.2, wall.length - 1.2, HEIGHT + 0.5, 2.8, 0.1, WALL, PARAPET, 0.2);
      }
    });
    entrance(kit, outline, kit.toFrame(STADIUM));
    // Roof plant: a stair penthouse near the middle of the slab and two vent boxes towards the ends.
    const { dir, length } = longestSide(outline);
    const at = (k: number): [number, number] => [centre[0] + dir[0] * k, centre[1] + dir[1] * k];
    kit.prism(rotBox(at(-length * 0.1), dir, 3.4, 2.4), HEIGHT, HEIGHT + 3.1, PLANT, ROOF);
    kit.prism(rotBox(at(length * 0.28), dir, 1.6, 1.3), HEIGHT, HEIGHT + 1.6, PLANT, ROOF);
    kit.prism(rotBox(at(-length * 0.32), dir, 1.4, 1.2), HEIGHT, HEIGHT + 1.4, { surface: "smooth", color: "#8c8f96", kind: KIND.bare }, ROOF);
  },
};
