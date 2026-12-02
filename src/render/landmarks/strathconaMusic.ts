/**
 * Strathcona Music Building / Royal Victoria College (FEAT-215.6), modelled by hand: grey
 * limestone wings, a crenellated arched portico on the Sherbrooke front of the RVC wing,
 * orange-red arched window surrounds, projecting bay windows and a central gable under a
 * steep slate roof.
 *
 * Plan: OSM outlines way/80263147 (Music) and way/46867133 (Royal Victoria College — the
 * Sherbrooke block). Openly licensed photographs (docs/provenance/landmark-references.json)
 * show the Sherbrooke front; other sides and heights are guesses. Banners, logos, crests,
 * the Queen Victoria statue and lettering are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { dentils, outlineQuoins } from "./ornament.ts";

export const MUSIC_HEIGHT = { porch: 5.6, eave: 14.5, ridge: 22, gable: 26 } as const;

/**
 * Sherbrooke facade of Royal Victoria College (east → west so out-normal points south).
 * The Music OSM way alone sits behind this block; street recognition needs this face.
 */
const FRONT: readonly [P2, P2] = [[145.92, -153.33], [115.26, -174.43]];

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

function dress(kit: Kit, outline: readonly P2[], eave: number, skipFront: boolean): void {
  eachWall(outline, (wall) => {
    kit.slab(wall, 0, wall.length, eave - 0.25, eave + 0.15, 0.3, TRIM);
    if (wall.length > 4) dentils(kit, wall, 0.4, wall.length - 0.4, eave - 0.7, TRIM, 0.55, 0.35, 0.3);
    const onFront = skipFront && wall.out[1] > 0.55 && wall.origin[1] > -180 && wall.length > 20;
    if (wall.length >= 3.5 && !onFront) facade(kit, wall, wall.length);
  });
  outlineQuoins(kit, outline, 1, eave - 1, TRIM, 6);
}

function portico(kit: Kit): void {
  const wall = edgeWall(FRONT[0], FRONT[1]);
  const length = wall.length;
  const mid = length / 2;
  const porch = ccw([
    onWall(wall, 0.8, 0.05),
    onWall(wall, length - 0.8, 0.05),
    onWall(wall, length - 1.5, 5.5),
    onWall(wall, 1.5, 5.5),
  ]);
  kit.prism(porch, 0.1, MUSIC_HEIGHT.porch, WALL, TRIM, SHADE);
  kit.solid(porch, 0.1, MUSIC_HEIGHT.porch);
  for (let u = 2.2; u < length - 2.2; u += 1.3) {
    kit.slab(wall, u - 0.42, u + 0.42, MUSIC_HEIGHT.porch, MUSIC_HEIGHT.porch + 0.9, 5.6, TRIM);
  }
  const face: Wall = { ...wall, origin: onWall(wall, 0, 5.45) };
  for (let i = 0; i < 5; i++) {
    const u = 3 + (i + 0.5) * ((length - 6) / 5);
    kit.panel(face, u - 1.35, u + 1.35, 0.35, 3.9, 0.08, SHADE);
    kit.halfDisc(face, u, 3.9, 1.35, 0.08, SHADE, 8);
    kit.halfDisc(face, u, 3.9, 1.15, 0.1, ARCH, 8);
  }
  const gable = ccw([
    onWall(wall, mid - 7, -0.15),
    onWall(wall, mid + 7, -0.15),
    onWall(wall, mid + 6, 1.5),
    onWall(wall, mid - 6, 1.5),
  ]);
  kit.prism(gable, MUSIC_HEIGHT.porch, MUSIC_HEIGHT.eave + 2.2, WALL, TRIM, SHADE);
  kit.solid(gable, MUSIC_HEIGHT.porch, MUSIC_HEIGHT.eave + 2.2);
  const gableFace: Wall = { ...wall, origin: onWall(wall, 0, 1.45) };
  for (const du of [-2.6, 0, 2.6]) {
    opening(kit, gableFace, mid + du, MUSIC_HEIGHT.porch + 1.0, MUSIC_HEIGHT.porch + 3.9, 1.6, {
      lit: 0.45, frame: FRAME, surround: "#c9c4b4",
    });
    kit.halfDisc(gableFace, mid + du, MUSIC_HEIGHT.porch + 3.9, 0.95, 0.1, ARCH, 8);
  }
  for (const du of [-1.8, 0, 1.8]) {
    opening(kit, gableFace, mid + du, MUSIC_HEIGHT.eave - 1.0, MUSIC_HEIGHT.eave + 1.0, 1.2, {
      lit: 0.35, frame: FRAME,
    });
    kit.halfDisc(gableFace, mid + du, MUSIC_HEIGHT.eave + 1.0, 0.7, 0.08, ARCH, 7);
  }
  const peak = MUSIC_HEIGHT.gable;
  const a = onWall(wall, mid - 6.2, 1.45);
  const b = onWall(wall, mid + 6.2, 1.45);
  const c = onWall(wall, mid, 1.45);
  kit.triangle(
    [[a[0], MUSIC_HEIGHT.eave + 2.2, a[1]], [b[0], MUSIC_HEIGHT.eave + 2.2, b[1]], [c[0], peak, c[1]]],
    [wall.out[0], 0.2, wall.out[1]],
    WALL,
  );
  kit.hipRoof(
    Math.min(a[0], b[0], c[0]) - 1,
    Math.max(a[0], b[0], c[0]) + 1,
    Math.min(a[1], b[1]) - 1,
    Math.max(a[1], b[1]) + 6,
    MUSIC_HEIGHT.eave + 2.2,
    peak - (MUSIC_HEIGHT.eave + 2.2),
    SLATE,
  );
  for (const side of [-1, 1] as const) {
    const u = mid + side * 11;
    if (u < 4 || u > length - 4) continue;
    const bay = ccw([
      onWall(wall, u - 2.2, -0.1),
      onWall(wall, u + 2.2, -0.1),
      onWall(wall, u + 1.6, 1.9),
      onWall(wall, u - 1.6, 1.9),
    ]);
    kit.prism(bay, 5.4, 12.8, WALL, TRIM, SHADE);
    kit.solid(bay, 5.4, 12.8);
    const bayFace: Wall = { ...wall, origin: onWall(wall, 0, 1.85) };
    for (const [y0, y1] of [[5.8, 8.4], [9.2, 12.2]] as const) {
      for (const du of [-1.0, 0, 1.0]) {
        opening(kit, bayFace, u + du, y0, y1, 0.9, { lit: 0.5, frame: FRAME });
      }
    }
  }
}

export const strathconaMusic: Landmark = {
  name: "strathcona-music",
  replaces: ["way/80263147", "way/46867133"],
  build(kit) {
    kit.frame("strathcona-music");
    const music = kit.world.buildings.find((b) => b.id === "way/80263147");
    const rvc = kit.world.buildings.find((b) => b.id === "way/46867133");
    if (!music || !rvc) return;
    kit.datum = kit.ground([130, -170]);
    const { eave, ridge } = MUSIC_HEIGHT;
    const musicOutline = kit.outline(music);
    const rvcOutline = kit.outline(rvc);
    kit.mass(musicOutline, eave, WALL, DECK);
    kit.mass(rvcOutline, eave, WALL, DECK);
    dress(kit, musicOutline, eave, false);
    dress(kit, rvcOutline, eave, true);
    kit.hipRoof(120, 185, -290, -195, eave, ridge - eave, SLATE);
    kit.hipRoof(90, 155, -230, -155, eave, ridge - eave, SLATE);
    portico(kit);
  },
};
