/**
 * Macdonald-Harrington Building (FEAT-215.6), modelled by hand: grey limestone mass with a
 * rusticated base, pedimented arched doorway, round-headed upper windows, and a steep slate
 * roof with a copper eave.
 *
 * Plan: the OSM outline of way/20168782. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the Sherbrooke face; other sides and
 * heights are guesses. Carved lettering and crests are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";

export const HARRINGTON_HEIGHT = { belt: 5.5, eave: 16.5, ridge: 22 } as const;

/** Sherbrooke-facing south span (east → west so out points south). */
const FRONT = edgeWall([-24.45, -148.41], [-42.12, -161.0]);

const WALL: Paint = stone("greystone", "#d8d2c4");
const BASE: Paint = stone("rusticated", "#cfc6b6");
const TRIM: Paint = stone("smooth", "#b8b0a0");
const SLATE: Paint = { surface: "slate", color: "#6a7278" };
const COPPER: Paint = { surface: "copper", kind: KIND.bare };
const SHADE: Paint = { surface: "smooth", color: "#2a2a30", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#4a5048";

function facade(kit: Kit, wall: Wall, length: number): void {
  const count = Math.max(1, Math.floor(length / 3.3));
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * length) / count;
    opening(kit, wall, u, 1.0, 3.6, 1.5, { lit: 0.4, frame: FRAME, surround: "#c9c4b4", hood: "flat" });
    opening(kit, wall, u, 6.2, 9.0, 1.55, { lit: 0.45, frame: FRAME, surround: "#c9c4b4" });
    roundArch(kit, wall, u, 10.2, 13.2, 1.55, TRIM, { lit: 0.5, frame: FRAME });
  }
  kit.slab(wall, 0, length, HARRINGTON_HEIGHT.belt - 0.2, HARRINGTON_HEIGHT.belt + 0.25, 0.28, TRIM);
  kit.slab(wall, 0, length, HARRINGTON_HEIGHT.eave - 0.4, HARRINGTON_HEIGHT.eave + 0.2, 0.35, COPPER);
  if (length > 4) dentils(kit, wall, 0.3, length - 0.3, HARRINGTON_HEIGHT.eave - 0.85, TRIM, 0.5, 0.3, 0.28);
}

function entrance(kit: Kit): void {
  const wall = FRONT;
  const mid = wall.length / 2;
  // Projecting door bay with pediment.
  kit.slab(wall, mid - 3.2, mid + 3.2, 0.1, 6.2, 1.4, TRIM);
  roundArch(kit, wall, mid, 0.8, 4.0, 2.0, SHADE, { lit: 0.9, opening: "portal" });
  for (const side of [-1, 1] as const) {
    kit.slab(wall, mid + side * 2.4 - 0.35, mid + side * 2.4 + 0.35, 0.2, 5.4, 1.5, TRIM);
  }
  kit.pediment(wall, mid - 3.4, mid + 3.4, 6.2, 1.6, 1.5, WALL, TRIM, 0.25);
  opening(kit, wall, mid, 7.0, 9.2, 1.6, { lit: 0.55, frame: FRAME });
  roundArch(kit, wall, mid, 9.8, 12.2, 1.6, TRIM, { lit: 0.45, frame: FRAME });
}

export const harrington: Landmark = {
  name: "macdonald-harrington",
  replaces: ["way/20168782"],
  build(kit) {
    kit.frame("macdonald-harrington");
    const building = kit.world.buildings.find((b) => b.id === "way/20168782");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-25, -175]);
    const { belt, eave, ridge } = HARRINGTON_HEIGHT;
    kit.walls(outline, "ground", belt, BASE);
    kit.cap(outline, belt, DECK);
    kit.solid(outline, "ground", belt);
    kit.walls(outline, belt, eave, WALL);
    kit.cap(outline, eave, DECK);
    kit.solid(outline, belt, eave);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const onFront = wall.out[1] > 0.55 && wall.origin[1] > -165 && wall.length > 8;
      if (!onFront) facade(kit, wall, wall.length);
    });
    outlineQuoins(kit, outline, 1, eave - 1, TRIM, 5);
    const [minX, maxX, minZ, maxZ] = outline.reduce(
      ([a, b, c, d], [x, z]) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)] as const,
      [Infinity, -Infinity, Infinity, -Infinity] as const,
    );
    kit.hipRoof(minX + 1, maxX - 1, minZ + 1, maxZ - 1, eave, ridge - eave, SLATE);
    entrance(kit);
  },
};
