/**
 * Administrative Pavilion (A) of the Royal Victoria Hospital, upper campus, modelled by hand as a
 * grey-stone institutional block: rough greystone walls, tall punched windows on four storeys, a
 * string course over the ground storey, a projecting cornice, a steep slate skirt above it and
 * slate-roofed stone gables on the long fronts (the Royal Victoria block's silhouette). No
 * lettering or signage is drawn.
 *
 * VERIFIED: the OSM outline of way/178696357 (77 corners: a long bent front with small bay and
 * turret corners on the south-east side, drawn as built) and the pack height (20.7 m). The Royal
 * Victoria's original 1893 buildings are public record as grey limestone.
 * APPROXIMATE (no photograph, and that this way is the original block is a reading, not a tag):
 * the greystone colour, the storey count and rhythm, the slate skirt and the gable spacing. The full
 * pitched roofs, the turret caps and the chimneys of the real building are NOT modelled: the outline
 * is too jagged for a cheap hip roof, so the roof is a flat lid behind the slate skirt.
 */
import { KIND } from "../facades/geometry.ts";
import { onWall, type At, type Kit, type Paint, type Wall } from "./kit.ts";
import { cornice, windowGrid } from "./campusBlock.ts";
import { eachWall } from "./stonework.ts";
import type { Landmark } from "./landmark.ts";
import { stone } from "./weather.ts";

export const ADMIN_PAVILION_HEIGHT = { base: 4.0, storey: 3.9, roof: 20.7 } as const;

const WALL: Paint = stone("greystone", "#a09c94", 0.8);
const TRIM: Paint = stone("smooth", "#c6c1b6", 0.5);
const SLATE: Paint = { surface: "smooth", color: "#5c646e", kind: KIND.bare };
const DECK: Paint = { surface: "flat", color: "#6d6b69" };

const SKIRT_RISE = 2.6;
const SKIRT_IN = 1.6;

/**
 * A slate-roofed gable on a wall: a stone triangle in the wall plane and the two roof slopes running back
 * `depth` to the ridge (5 triangles; the back is left open, it is never seen from outside).
 */
function gablet(kit: Kit, wall: Wall, u0: number, u1: number, y: number, rise: number, depth: number): void {
  const mid = (u0 + u1) / 2;
  const at = (u: number, h: number, out: number): At => {
    const [s, d] = onWall(wall, u, out);
    return [s, h, d];
  };
  const facing: At = [wall.out[0], 0, wall.out[1]];
  kit.triangle([at(u0, y, 0.25), at(u1, y, 0.25), at(mid, y + rise, 0.25)], facing, WALL);
  kit.quad([at(u0, y, 0.3), at(mid, y + rise, 0.3), at(mid, y + rise, -depth), at(u0, y, -depth)], [-wall.along[0], 1, -wall.along[1]], SLATE);
  kit.quad([at(u1, y, 0.3), at(mid, y + rise, 0.3), at(mid, y + rise, -depth), at(u1, y, -depth)], [wall.along[0], 1, wall.along[1]], SLATE);
}

export const administrativePavilion: Landmark = {
  name: "administrative-pavilion",
  replaces: ["way/178696357"],
  build(kit: Kit) {
    kit.frame("administrative-pavilion");
    const building = kit.world.buildings.find((b) => b.id === "way/178696357");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([
      outline.reduce((n, p) => n + p[0], 0) / outline.length,
      outline.reduce((n, p) => n + p[1], 0) / outline.length,
    ]);
    const { base, storey, roof } = ADMIN_PAVILION_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    windowGrid(kit, outline, {
      height: roof, base, storey, bay: 3.8, fill: 0.42, paneHeight: 2.3, sill: 0.9, frame: "#3b3d40", lit: 0.4,
      minWall: 3.5, groundPane: { fill: 0.5, sill: 0.4, head: base - 0.5 },
    });
    eachWall(outline, (wall) => {
      if (wall.length < 3.5) return;
      kit.panel(wall, 0.05, wall.length - 0.05, base - 0.15, base + 0.25, 0.12, TRIM);
      // Steep slate skirt behind the cornice (a pitched attic seen from the street), then slate-roofed gables on the long fronts.
      const top = roof + SKIRT_RISE;
      const at = (u: number, y: number, out: number): At => {
        const [s, d] = onWall(wall, u, out);
        return [s, y, d];
      };
      kit.quad([at(0.3, roof + 0.4, 0.2), at(wall.length - 0.3, roof + 0.4, 0.2), at(wall.length - 0.3, top, -SKIRT_IN), at(0.3, top, -SKIRT_IN)],
        [wall.out[0], 1.2, wall.out[1]], SLATE);
      if (wall.length < 12) return;
      const count = Math.floor(wall.length / 14) + 1;
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        gablet(kit, wall, u - 3.6, u + 3.6, roof + 0.4, 5.6, 5);
      }
    });
    cornice(kit, outline, roof, TRIM, 0.45, 3.5);
  },
};
