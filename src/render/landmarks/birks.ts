/**
 * Birks Building (FEAT-215.6), modelled by hand: grey limestone mass with tall chapel-like
 * arched windows, a projecting porch, and a steep slate roof that reads as the former
 * Divinity Hall.
 *
 * Plan: the OSM outline of way/21341787. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the University Street face; other sides
 * and heights are guesses. Lettering and crests are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { edgeWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";

export const BIRKS_HEIGHT = { porch: 5.5, eave: 14, ridge: 22 } as const;

/** University Street approach (roughly south-east face). */
const FRONT = edgeWall([-144.61, -290.46], [-126.22, -317.71]);

const WALL: Paint = stone("greystone", "#d2ccc0");
const TRIM: Paint = stone("smooth", "#b8b2a4");
const SLATE: Paint = { surface: "slate", color: "#5a6268" };
const SHADE: Paint = { surface: "smooth", color: "#2a2a30", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#4a5048";

function facade(kit: Kit, wall: Wall, length: number): void {
  const count = Math.max(1, Math.floor(length / 3.8));
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * length) / count;
    opening(kit, wall, u, 1.1, 3.5, 1.4, { lit: 0.4, frame: FRAME, surround: "#c9c4b4", hood: "flat" });
    // Tall chapel-like lights.
    roundArch(kit, wall, u, 5.0, 11.5, 1.7, TRIM, { lit: 0.55, frame: FRAME });
  }
  kit.slab(wall, 0, length, BIRKS_HEIGHT.eave - 0.35, BIRKS_HEIGHT.eave + 0.2, 0.3, TRIM);
  if (length > 4) dentils(kit, wall, 0.3, length - 0.3, BIRKS_HEIGHT.eave - 0.8, TRIM, 0.5, 0.32, 0.28);
}

function porch(kit: Kit): void {
  const wall = FRONT;
  const mid = wall.length / 2;
  kit.slab(wall, mid - 3.5, mid + 3.5, 0.1, BIRKS_HEIGHT.porch, 2.8, WALL);
  kit.slab(wall, mid - 3.6, mid + 3.6, BIRKS_HEIGHT.porch, BIRKS_HEIGHT.porch + 0.35, 3.0, TRIM);
  roundArch(kit, wall, mid, 0.6, 4.2, 2.2, SHADE, { lit: 0.9, opening: "portal" });
  for (const side of [-1, 1] as const) {
    kit.slab(wall, mid + side * 2.6 - 0.3, mid + side * 2.6 + 0.3, 0.2, BIRKS_HEIGHT.porch, 2.9, TRIM);
  }
  kit.pediment(wall, mid - 3.5, mid + 3.5, BIRKS_HEIGHT.porch + 0.35, 1.8, 2.9, WALL, TRIM, 0.25);
}

export const birks: Landmark = {
  name: "birks",
  replaces: ["way/21341787"],
  build(kit) {
    kit.frame("birks");
    const building = kit.world.buildings.find((b) => b.id === "way/21341787");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-145, -310]);
    const { eave, ridge } = BIRKS_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      facade(kit, wall, wall.length);
    });
    outlineQuoins(kit, outline, 1, eave - 1, TRIM, 5);
    const [minX, maxX, minZ, maxZ] = outline.reduce(
      ([a, b, c, d], [x, z]) => [Math.min(a, x), Math.max(b, x), Math.min(c, z), Math.max(d, z)] as const,
      [Infinity, -Infinity, Infinity, -Infinity] as const,
    );
    kit.hipRoof(minX + 1, maxX - 1, minZ + 1, maxZ - 1, eave, ridge - eave, SLATE);
    porch(kit);
  },
};
