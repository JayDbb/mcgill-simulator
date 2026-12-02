/**
 * Strathcona Music Building (FEAT-215.6), modelled by hand: grey limestone wings around a
 * courtyard, a crenellated arched portico, orange-red arched window surrounds, projecting
 * bay windows and a central gable under a steep slate roof.
 *
 * Plan: the OSM outline of way/80263147. Openly licensed photographs
 * (docs/provenance/landmark-references.json) show the Sherbrooke front; the other sides and
 * all heights are guesses. Banners, logos, crests, the Queen Victoria statue and lettering
 * are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";

export const MUSIC_HEIGHT = { porch: 5.2, eave: 14.5, ridge: 22, gable: 26 } as const;

/** Approximate Sherbrooke-facing front span in world metres (south edge of the forecourt). */
const FRONT: readonly [P2, P2] = [[175, -255], [145, -270]];

const WALL: Paint = stone("greystone", "#cfc9bc");
const TRIM: Paint = stone("smooth", "#b9b2a4");
const ARCH: Paint = stone("brick", "#b85a3c");
const SLATE: Paint = { surface: "slate", color: "#6a7278" };
const SHADE: Paint = { surface: "smooth", color: "#58544c", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#7a9080";

function facade(kit: Kit, wall: Wall, length: number): void {
  const count = Math.max(1, Math.floor(length / 3.4));
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * length) / count;
    for (const [y0, y1] of [[1.2, 3.4], [5.8, 8.6], [10.2, 12.8]] as const) {
      if (opening(kit, wall, u, y0, y1, 1.45, { lit: 0.4, frame: FRAME, surround: "#c9c4b4", hood: "flat" })) {
        kit.halfDisc(wall, u, y1, 0.85, 0.08, ARCH, 8);
      }
    }
  }
}

function portico(kit: Kit): void {
  const wall = edgeWall(FRONT[0], FRONT[1]);
  const length = wall.length;
  const mid = length / 2;
  const porch = ccw([
    onWall(wall, 1, 0.1),
    onWall(wall, length - 1, 0.1),
    onWall(wall, length - 2, 4.2),
    onWall(wall, 2, 4.2),
  ]);
  kit.prism(porch, 0.1, MUSIC_HEIGHT.porch, WALL, TRIM, SHADE);
  kit.solid(porch, 0.1, MUSIC_HEIGHT.porch);
  // Crenellations along the porch lid.
  for (let u = 2.5; u < length - 2.5; u += 1.4) {
    kit.slab(wall, u - 0.35, u + 0.35, MUSIC_HEIGHT.porch, MUSIC_HEIGHT.porch + 0.7, 4.3, TRIM);
  }
  const face: Wall = { ...wall, origin: onWall(wall, 0, 4.15) };
  for (let i = 0; i < 5; i++) {
    const u = 3 + (i + 0.5) * ((length - 6) / 5);
    kit.panel(face, u - 1.1, u + 1.1, 0.4, 3.6, 0.06, SHADE);
    kit.halfDisc(face, u, 3.6, 1.1, 0.06, SHADE, 8);
  }
  // Central gable mass above the porch.
  const gable = ccw([
    onWall(wall, mid - 6, -0.2),
    onWall(wall, mid + 6, -0.2),
    onWall(wall, mid + 5, 1.2),
    onWall(wall, mid - 5, 1.2),
  ]);
  kit.prism(gable, MUSIC_HEIGHT.porch, MUSIC_HEIGHT.eave + 2, WALL, TRIM, SHADE);
  kit.solid(gable, MUSIC_HEIGHT.porch, MUSIC_HEIGHT.eave + 2);
  const gableFace: Wall = { ...wall, origin: onWall(wall, 0, 1.15) };
  for (const du of [-2.2, 0, 2.2]) {
    opening(kit, gableFace, mid + du, MUSIC_HEIGHT.porch + 1.2, MUSIC_HEIGHT.porch + 3.6, 1.5, {
      lit: 0.45, frame: FRAME, surround: "#c9c4b4",
    });
    kit.halfDisc(gableFace, mid + du, MUSIC_HEIGHT.porch + 3.6, 0.85, 0.1, ARCH, 8);
  }
  for (const du of [-1.6, 0, 1.6]) {
    opening(kit, gableFace, mid + du, MUSIC_HEIGHT.eave - 1.2, MUSIC_HEIGHT.eave + 0.8, 1.1, {
      lit: 0.35, frame: FRAME,
    });
    kit.halfDisc(gableFace, mid + du, MUSIC_HEIGHT.eave + 0.8, 0.65, 0.08, ARCH, 7);
  }
  // Triangular gable peak.
  const peak = MUSIC_HEIGHT.gable;
  const a = onWall(wall, mid - 5.5, 1.15);
  const b = onWall(wall, mid + 5.5, 1.15);
  const c = onWall(wall, mid, 1.15);
  kit.triangle([[a[0], MUSIC_HEIGHT.eave + 2, a[1]], [b[0], MUSIC_HEIGHT.eave + 2, b[1]], [c[0], peak, c[1]]],
    [wall.out[0], 0.2, wall.out[1]], WALL);
  kit.hipRoof(mid - 6, mid + 6, 1.0, 4.5, MUSIC_HEIGHT.eave + 2, peak - (MUSIC_HEIGHT.eave + 2), SLATE);
  // Bay windows either side of the gable.
  for (const side of [-1, 1] as const) {
    const u = mid + side * 9.5;
    const bay = ccw([
      onWall(wall, u - 2.2, -0.1),
      onWall(wall, u + 2.2, -0.1),
      onWall(wall, u + 1.6, 1.6),
      onWall(wall, u - 1.6, 1.6),
    ]);
    kit.prism(bay, 5.2, 12.8, WALL, TRIM, SHADE);
    kit.solid(bay, 5.2, 12.8);
    const bayFace: Wall = { ...wall, origin: onWall(wall, 0, 1.55) };
    for (const [y0, y1] of [[5.8, 8.4], [9.2, 12.2]] as const) {
      for (const du of [-1.1, 0, 1.1]) {
        opening(kit, bayFace, u + du, y0, y1, 0.95, { lit: 0.5, frame: FRAME });
      }
    }
  }
}

export const strathconaMusic: Landmark = {
  name: "strathcona-music",
  replaces: ["way/80263147"],
  build(kit) {
    kit.frame("strathcona-music");
    const building = kit.world.buildings.find((b) => b.id === "way/80263147");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([151, -240]);
    const { eave, ridge } = MUSIC_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      kit.slab(wall, 0, wall.length, eave - 0.25, eave + 0.15, 0.3, TRIM);
      if (wall.length > 4) dentils(kit, wall, 0.4, wall.length - 0.4, eave - 0.7, TRIM, 0.55, 0.35, 0.3);
      // Skip the Sherbrooke front; the portico draws it.
      const onFront = wall.out[1] > 0.55 && wall.origin[1] < -250;
      if (wall.length >= 3.5 && !onFront) facade(kit, wall, wall.length);
    });
    outlineQuoins(kit, outline, 1, eave - 1, TRIM, 6);
    kit.hipRoof(130, 175, -270, -230, eave, ridge - eave, SLATE);
    portico(kit);
  },
};
