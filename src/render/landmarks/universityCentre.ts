/**
 * University Centre (the Shatner Building, 3480 McTavish Street; ARCOP, 1965), modelled by hand as
 * a mid-century concrete block: a visible frame of piers and floor bands with wide glazed bays
 * between them, a flat roof with a heavy parapet, and a deep concrete entrance canopy on the
 * McTavish (+s) face.
 *
 * Plan: the OSM outline of way/30176564 (verified), about 38 by 37 m. The architect and date are
 * public record; no photograph was available, so the storey count, bay rhythm, canopy size and
 * the colours are APPROXIMATE.
 */
import type { Kit, Paint, Wall } from "./kit.ts";
import { onWall } from "./kit.ts";
import { brick, stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const CENTRE_AXIS = [0.8192, 0.5736] as const;
export const CENTRE_HEIGHT = { ground: 4.6, storey: 4.2, storeys: 4, roof: 21.6 } as const;

const CONCRETE: Paint = stone("concrete", "#dad6cc");
const BAND: Paint = stone("concrete", "#c7c3b9");
const PANEL: Paint = brick("#c9a894", 0.6, 0.5);
const DECK: Paint = { surface: "flat", color: "#8e8b84" };
const FRAME = "#3f4a50";

export const universityCentre: Landmark = {
  name: "university-centre",
  replaces: ["way/30176564"],
  build(kit: Kit) {
    kit.frame("university-centre", CENTRE_AXIS);
    const building = kit.world.buildings.find((b) => b.id === "way/30176564");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-137, 141]);
    const { ground, storey, storeys, roof } = CENTRE_HEIGHT;
    kit.mass(outline, roof, CONCRETE, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 4) return;
      kit.slab(wall, 0, wall.length, -2, 0.7, 0.2, BAND);
      kit.slab(wall, 0, wall.length, roof - 1.3, roof + 0.7, 0.4, BAND);
      const bays = Math.max(1, Math.floor(wall.length / 4.7));
      const bay = wall.length / bays;
      for (let k = 0; k < storeys; k++) {
        const y0 = ground + k * storey;
        kit.slab(wall, 0, wall.length, y0 - 0.45, y0 + 0.1, 0.35, BAND);
        for (let i = 0; i < bays; i++) {
          const u = (i + 0.5) * bay;
          // A brick spandrel under a wide glazed bay.
          kit.panel(wall, u - bay / 2 + 0.3, u + bay / 2 - 0.3, y0 + 0.1, y0 + 1.1, 0.05, PANEL);
          opening(kit, wall, u, y0 + 1.15, y0 + storey - 0.6, bay - 1.1, { lit: 0.45, frame: FRAME, surround: null });
        }
      }
      for (let i = 0; i <= bays; i++) {
        const u = Math.min(wall.length - 0.2, Math.max(0.2, i * bay));
        kit.slab(wall, u - 0.2, u + 0.2, 0.7, roof - 1.3, 0.3, BAND);
      }
      // The ground floor is glazed between the piers.
      for (let i = 0; i < bays; i++) {
        opening(kit, wall, (i + 0.5) * bay, 0.9, ground - 0.6, bay - 1.0, { lit: 0.6, frame: FRAME, surround: null });
      }
    });
    // Entrance canopy on the McTavish (+s) face, centred on d = 141.
    const face: Wall = { origin: [-137, 129], along: [0, 1], out: [1, 0] };
    kit.slab(face, 1.5, 22.5, ground - 0.2, ground + 0.5, 3.8, BAND);
    for (const u of [2.5, 21.5]) {
      const [s, d] = onWall(face, u, 3.2);
      kit.box(s - 0.25, s + 0.25, d - 0.25, d + 0.25, 0, ground - 0.2, CONCRETE);
    }
  },
};
