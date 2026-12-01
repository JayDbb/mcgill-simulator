/**
 * The McIntyre Medical Building (FEAT-201.7), modelled by hand: a curved tower of ribbon
 * windows over pale panels, thin sunshades with snow on them above every window band,
 * tall vertical ribs, a louvred plant storey and a glazed base.
 *
 * Plan: the OSM outline of way/1434436103, which is inside the pack bounds, as the
 * recorded decision OPS-001.5 requires. One openly licensed photograph shows part of one
 * side (docs/provenance/landmark-references.json); the rest repeats it, and every height
 * is a guess. The sculpture, the neighbouring buildings and all lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import type { Paint } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";

export const MCINTYRE_HEIGHT = { base: 9, storey: 3.5, storeys: 12, roof: 56 } as const;

const PANEL: Paint = { surface: "smooth", color: "#d9d6cb" };
const RIB: Paint = { surface: "concrete", color: "#f3ead4" };
const SHADE: Paint = { surface: "smooth", color: "#9aa4b2" };
const SNOW: Paint = { surface: "smooth", color: "#dfe6f2", kind: KIND.bare };
const GLASS: Paint = { surface: "smooth", color: "#2a3140", kind: KIND.bare };
const LOUVRE: Paint = { surface: "smooth", color: "#4b4038", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#707882";

export const mcintyre: Landmark = {
  name: "mcintyre",
  replaces: ["way/1434436103"],
  build(kit) {
    kit.frame("mcintyre");
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/1434436103")!);
    // The ground along the Pine side, where the tower stands lowest.
    kit.datum = kit.ground([-515, 91]);
    const { base, storey, storeys, roof } = MCINTYRE_HEIGHT;
    kit.walls(outline, "ground", base, GLASS);
    kit.walls(outline, base, roof, PANEL);
    kit.cap(outline, roof, DECK);
    kit.solid(outline, "ground", roof);
    let run = 0;
    eachWall(outline, (wall) => {
      const { length } = wall;
      const columns = Math.max(1, Math.round(length / 2.6));
      const width = length / columns;
      for (let i = 0; i < columns; i++) {
        const u = (i + 0.5) * width;
        for (const y of [0.8, 5]) opening(kit, wall, u, y, y + 3.2, Math.max(0.5, width - 0.25), { lit: 0.6, frame: FRAME });
        for (let k = 0; k < storeys; k++) {
          const y = base + k * storey;
          opening(kit, wall, u, y + 1.4, y + 3.1, Math.max(0.5, width - 0.14), { lit: 0.38, frame: FRAME });
        }
        kit.panel(wall, u - width / 2 + 0.2, u + width / 2 - 0.2, base + storeys * storey + 0.7, roof - 0.8, 0.07, LOUVRE);
      }
      for (let k = 0; k <= storeys; k++) {
        const y = base + k * storey;
        if (Math.max(kit.ground(wall.origin), -99) > y - 0.5) continue;
        if (k < storeys) {
          kit.slab(wall, 0, length, y + 3.2, y + 3.32, 0.55, SHADE);
          kit.slab(wall, 0, length, y + 3.32, y + 3.42, 0.52, SNOW);
        }
      }
      kit.slab(wall, 0, length, base - 0.5, base + 0.3, 0.45, RIB);
      kit.slab(wall, 0, length, roof - 0.5, roof + 0.4, 0.3, RIB);
      // A rib about every seven metres round the curve.
      run += length;
      if (run >= 7) {
        run = 0;
        kit.slab(wall, 0, Math.min(0.7, length), Math.min(base, kit.ground(wall.origin) - 0.3), roof + 0.6, 0.65, RIB);
      }
    });
  },
};
