/**
 * The Ferrier Building (way/21340757), the modern five-storey teaching block beside the Arts
 * Building and the McTavish pumping station, modelled by hand: pale buff precast concrete in horizontal
 * floor bands, dark ribbon windows in even bays, a deep ground-floor canopy and glazed entrance on
 * the longest front, a low parapet, and a flat roof crowded with mechanical boxes, stacks and ducts.
 *
 * Verified from the pack: the outline and the height (21 m). Approximated, from the aerial
 * photograph of Rutherford Park (assets/README.md, local only: flat roofs with ducts and plant on
 * top, a stepped plan) and public knowledge of a 1960s-70s campus block: the storey count, the
 * bay rhythm, the colours, the canopy and the position of the rooftop plant. Nothing about the
 * real facade materials is verified; the pack's own facade tag for it is not used.
 * No lettering, crest or flag is drawn.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, ngon, onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { stone } from "./weather.ts";

export const FERRIER_HEIGHT = { floor: 4.1, storeys: 5, parapet: 0.9 } as const;
const WALL: Paint = stone("concrete", "#cbbfa8");
const BASE: Paint = stone("rusticated", "#8f8a80");
const BAND: Paint = stone("smooth", "#d8d2c4");
const PLANT: Paint = { surface: "smooth", color: "#a8aaa8", kind: KIND.bare };
const DUCT: Paint = { surface: "smooth", color: "#c4c6c4", kind: KIND.bare };
const ROOF: Paint = { surface: "flat", color: "#7b7d80" };
const FRAME = "#44566a";

export const ferrier: Landmark = {
  name: "ferrier",
  replaces: ["way/21340757"],
  build(kit: Kit) {
    kit.frame("ferrier");
    const building = kit.world.buildings.find((b) => b.id === "way/21340757");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as P2, [0, 0] as P2);
    kit.datum = kit.ground(centre);
    const { floor, storeys, parapet } = FERRIER_HEIGHT;
    const eave = floor * storeys;
    const top = eave + parapet;

    kit.walls(outline, "ground", 1.2, BASE);
    kit.walls(outline, 1.2, top, WALL);
    kit.cap(outline, top, ROOF);
    kit.solid(outline, "ground", top);

    let front: (Wall & { length: number }) | undefined;
    eachWall(outline, (wall) => {
      if (!front || wall.length > front.length) front = wall;
    });

    eachWall(outline, (wall) => {
      const len = wall.length;
      if (len < 3) return;
      const bays = Math.max(1, Math.floor(len / 3.4));
      const w = len / bays;
      for (let k = 0; k < storeys; k++) {
        const y0 = k * floor + 1.15;
        // A pale floor band under each row of windows, flat on the wall.
        kit.panel(wall, 0, len, k * floor + 0.75, y0 + 0.2, 0.07, BAND);
        for (let i = 0; i < bays; i++) {
          if (wall === front && k === 0 && Math.abs((i + 0.5) * w - len / 2) < 4.2) continue;
          opening(kit, wall, (i + 0.5) * w, y0 + (k === 0 ? 0.4 : 0), y0 + 2.35, Math.min(2.5, w - 0.9), { lit: 0.35, frame: FRAME });
        }
      }
      kit.panel(wall, 0, len, eave - 0.2, eave + 0.35, 0.1, BAND);
      kit.panel(wall, 0, len, top - 0.2, top + 0.02, 0.1, BAND);
    });

    // Entrance: a deep flat canopy on two posts over glazed doors, in the middle of the longest wall.
    if (front) {
      const mid = front.length / 2;
      const canopy = ccw([onWall(front, mid - 4.5, 0), onWall(front, mid + 4.5, 0), onWall(front, mid + 4.5, 3.4), onWall(front, mid - 4.5, 3.4)]);
      kit.prism(canopy, 4.1, 4.6, BAND, BAND, BAND);
      for (const du of [-4.2, 4.2]) {
        kit.prism(ccw([onWall(front, mid + du - 0.2, 3.0), onWall(front, mid + du + 0.2, 3.0), onWall(front, mid + du + 0.2, 3.4), onWall(front, mid + du - 0.2, 3.4)]), "ground", 4.1, BAND, null);
      }
      kit.panel(front, mid - 3.6, mid + 3.6, 0.8, 3.9, 0.08, { surface: "smooth", color: "#252b33", kind: KIND.bare });
      opening(kit, front, mid - 1.8, 1.0, 3.5, 3.0, { lit: 0.7, frame: FRAME, opening: "portal" });
      opening(kit, front, mid + 1.8, 1.0, 3.5, 3.0, { lit: 0.7, frame: FRAME, opening: "portal" });
    }

    // Rooftop plant, laid out in the frame of the longest wall; u runs along it, o inward from it.
    const roofWall: Wall = front ?? { origin: centre, along: [1, 0], out: [0, 1] };
    const L = front?.length ?? 40;
    const box = (u0: number, u1: number, o0: number, o1: number, h: number, paint: Paint): void => {
      kit.prism(ccw([onWall(roofWall, u0, -o0), onWall(roofWall, u1, -o0), onWall(roofWall, u1, -o1), onWall(roofWall, u0, -o1)]), top, top + h, paint, ROOF);
    };
    box(L * 0.12, L * 0.42, 6, 14, 3.2, PLANT);
    box(L * 0.55, L * 0.78, 8, 13, 2.2, PLANT);
    box(L * 0.3, L * 0.38, 15, 19, 4.8, PLANT);
    box(L * 0.1, L * 0.9, 4.2, 4.9, 0.5, DUCT);
    box(L * 0.12, L * 0.14, 4.5, 20, 0.5, DUCT);
    box(L * 0.64, L * 0.66, 4.5, 20, 0.5, DUCT);
    const stack = onWall(roofWall, L * 0.7, -17);
    kit.prism(ngon(stack[0], stack[1], 0.9, 8), top, top + 6.2, DUCT, PLANT);
  },
};
