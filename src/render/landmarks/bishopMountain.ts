/**
 * Bishop Mountain Hall (OSM way/28326202, 3935 Rue University), the round residence west of Forbes
 * Field: a concrete drum of three storeys with a continuous ribbon of windows at each floor between
 * pale concrete bands, a coped flat roof and a lower inner drum rising from the middle of the roof.
 *
 * Verified from the pack: the outline (a 28-sided ring, about 39 m across) and the 10.5 m height.
 * Estimated from the aerial reference (local photos indexed in assets/README.md; none is stored or
 * used as a texture): the concrete colour, the inner drum (the ring and the lighter centre seen
 * from above) and the window banding. Signs and the ground-floor fit-out are left out.
 */
import { ccw, ngon, type Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { entrance, floors, parapet, startResidence } from "./residenceBlocks.ts";
import { stone } from "./weather.ts";

const WALL: Paint = stone("concrete", "#a9a8a2", 0.8);
const ROOF: Paint = { surface: "smooth", color: "#b8b9bb" };
const INNER: Paint = stone("concrete", "#b6b5ae", 0.6);
/** Where the entrance faces: the middle of Forbes Field, in world metres (approximate). */
const STADIUM: [number, number] = [-570, -745];
const HEIGHT = 10.5;

export const bishopMountain: Landmark = {
  name: "bishop-mountain-hall",
  replaces: ["way/28326202"],
  build(kit) {
    const { outline, centre } = startResidence(kit, "bishop-mountain-hall", "way/28326202");
    kit.mass(outline, HEIGHT, WALL, ROOF);
    floors(kit, outline, { storeys: 3, floor: 3.2, sill: 1.0, high: 1.8, width: 1.5, bay: 3.6, lit: 0.18, ribbon: true });
    parapet(kit, outline, HEIGHT);
    entrance(kit, outline, kit.toFrame(STADIUM));
    // Inner drum: a smaller round block with a ring of high windows and its own flat roof.
    const radius = Math.hypot(outline[0]![0] - centre[0], outline[0]![1] - centre[1]);
    const inner = ccw(ngon(centre[0], centre[1], radius * 0.4, 16));
    kit.prism(inner, HEIGHT, HEIGHT + 3.4, INNER, ROOF);
    floors(kit, inner, { storeys: 1, floor: 3, sill: HEIGHT + 0.7, high: 1.6, width: 1.3, bay: 3.2, lit: 0.25, ribbon: true });
  },
};
