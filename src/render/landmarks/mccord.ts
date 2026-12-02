/**
 * McCord Stewart Museum (former McGill Union, Percy Nobbs), Sherbrooke Street, modelled by hand
 * as pale grey stone over a rusticated base, two storeys of stone-framed windows, a projecting
 * entrance bay with an arched door, a dentilled cornice and a steep slate hip roof with dormers.
 *
 * Plan: the OSM outline of way/141017746 (verified). The street front is the long edge facing
 * Sherbrooke (+d in the frame below). No photograph of the building was available: the architect
 * and the Arts and Crafts tradition are public record, but every height, the roof shape, the window
 * rhythm and the entrance are APPROXIMATE. The glass additions at the back are left as plain mass.
 */
import { KIND } from "../facades/geometry.ts";
import { onWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";
import { dentils } from "./ornament.ts";

export const MCCORD_AXIS = [0.8192, 0.5736] as const;
export const MCCORD_HEIGHT = { base: 4.4, eave: 17.6, ridge: 24.6 } as const;

const WALL: Paint = stone("limestone", "#ece6d6");
const BASE: Paint = stone("rusticated", "#d9d3c2");
const TRIM: Paint = stone("smooth", "#e0dccf");
const SLATE: Paint = { surface: "slate", color: "#c9c6cc" };
const DECK: Paint = { surface: "flat" };
const DARK: Paint = { surface: "smooth", color: "#2b2b30", kind: KIND.bare };
const FRAME = "#4b4a46";

/** A small gabled dormer standing in the front slope of the roof, 1.9 m behind the eave line. */
function dormer(kit: Kit, wall: Wall, u: number, y: number): void {
  const w = 1.1;
  const w2: Wall = { ...wall, origin: onWall(wall, 0, -1.9) };
  kit.slab(w2, u - w, u + w, y, y + 2.3, 0, TRIM, -3);
  kit.window(w2, u, y + 0.35, y + 1.95, 1.3, { surround: null, lit: 0.5, frame: FRAME });
  kit.pediment(w2, u - w - 0.2, u + w + 0.2, y + 2.3, 1.2, 0, SLATE, TRIM, 0.18);
}

export const mccord: Landmark = {
  name: "mccord",
  replaces: ["way/141017746"],
  build(kit) {
    kit.frame("mccord", MCCORD_AXIS);
    const building = kit.world.buildings.find((b) => b.id === "way/141017746");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([96, -127]);
    const { base, eave, ridge } = MCCORD_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const front = wall.out[1] > 0.7 && wall.length > 20;
      kit.slab(wall, 0, wall.length, -2, base, 0.25, BASE);
      kit.slab(wall, 0, wall.length, base, base + 0.35, 0.4, TRIM);
      kit.slab(wall, 0, wall.length, eave - 1.1, eave - 0.6, 0.35, TRIM);
      kit.slab(wall, 0, wall.length, eave - 0.6, eave + 0.2, 0.7, TRIM);
      if (wall.length > 5) dentils(kit, wall, 0.4, wall.length - 0.4, eave - 1.5, TRIM, 0.55, 0.3, 0.3);
      const bayW = front ? 4.2 : 4.6;
      const count = Math.max(1, Math.floor(wall.length / bayW));
      const mid = wall.length / 2;
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        if (front && Math.abs(u - mid) < 3.4) continue;
        const gap = Math.min(1.9, wall.length / count - 1.1);
        opening(kit, wall, u, 0.9, 3.4, Math.min(1.5, gap), { lit: 0.4, frame: FRAME });
        opening(kit, wall, u, base + 1.1, base + 5.3, gap, { lit: 0.55, frame: FRAME, surround: "#d8d4c6" });
        opening(kit, wall, u, base + 6.7, base + 11.0, gap, { lit: 0.55, frame: FRAME, surround: "#d8d4c6" });
        // Pilaster strips between the bays.
        if (i > 0) kit.slab(wall, (i * wall.length) / count - 0.22, (i * wall.length) / count + 0.22, base + 0.35, eave - 1.1, 0.16, TRIM);
      }
      if (!front) return;
      // The entrance bay: a projecting stone porch with a round-headed door and a gable above.
      kit.slab(wall, mid - 3.5, mid + 3.5, 0, eave - 1.1, 0.9, WALL);
      kit.slab(wall, mid - 3.7, mid + 3.7, base + 0.35, base + 0.7, 1.1, TRIM);
      kit.slab(wall, mid - 3.7, mid + 3.7, eave - 1.5, eave - 0.6, 1.2, TRIM);
      for (const side of [-1, 1]) kit.slab(wall, mid + side * 3.4 - 0.25, mid + side * 3.4 + 0.25, 0, eave - 1.5, 1.05, TRIM);
      const porch: Wall = { ...wall, origin: onWall(wall, 0, 0.9) };
      roundArch(kit, porch, mid, 0.3, 3.6, 3.0, TRIM, { lit: 0.85, opening: "portal", frame: FRAME });
      kit.slab(porch, mid - 2.2, mid + 2.2, -0.3, 0.2, 1.4, BASE);
      opening(kit, porch, mid, base + 1.6, base + 5.6, 2.2, { lit: 0.7, frame: FRAME, surround: "#d8d4c6" });
      roundArch(kit, porch, mid, base + 7.0, base + 9.6, 2.2, TRIM, { lit: 0.7, frame: FRAME });
      kit.pediment(wall, mid - 3.9, mid + 3.9, eave + 0.2, 2.2, 0.4, WALL, TRIM, 0.28);
      // Dormers along the front slope.
      for (let i = 0; i < count; i += 2) {
        const u = ((i + 0.5) * wall.length) / count;
        if (Math.abs(u - mid) > 5.5) dormer(kit, wall, u, eave + 0.9);
      }
    });
    // The hip roof over the main block, set slightly proud of the eave.
    kit.hipRoof(69.0 - 0.3, 123.3 + 0.3, -157.2, -127.0 + 0.3, eave + 0.2, ridge - eave, SLATE);
  },
};
