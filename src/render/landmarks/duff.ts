/**
 * Duff Medical Building (FEAT-215.6), modelled by hand: cool grey limestone mass with tall
 * windows, a corner turret under a green copper cone, and a steep copper roof that follows
 * the footprint (the crow-stepped gable was dropped: it floated past the walls).
 *
 * Plan: the OSM outline of way/23815120. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the University/Pine face; other sides
 * and heights are guesses. Banners and logos are left out.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, ngon, onWall, type At, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { insetRing, simplifyRing } from "./campusShared.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, spire } from "./stonework.ts";
import { portalDoor } from "./portalDoor.ts";
import { dentils, outlineQuoins } from "./ornament.ts";

export const DUFF_HEIGHT = { eave: 14.5, ridge: 28, turret: 32 } as const;

/** Cool greystone ashlar — smooth+tint still read as warm brick under the pixel look. */
const WALL: Paint = { surface: "greystone", color: "#c5ccd4", kind: KIND.bare };
const TRIM: Paint = { surface: "smooth", color: "#dce2e8", kind: KIND.bare };
const COPPER: Paint = { surface: "copper", color: "#3f8a64", kind: KIND.bare };
const COPPER_DARK: Paint = { surface: "copper", color: "#2f6a4c", kind: KIND.bare };
const FRAME = "#4a5048";

/**
 * A steep copper roof that follows the real (rotated, many-cornered) outline instead of its
 * bounding box: each tier steps in from the eave ring, so the roof never passes the wall line.
 */
function copperRoof(kit: Kit, outline: readonly P2[], eave: number, rise: number): void {
  const tiers = [[3.0, 0.55], [3.0, 0.45]] as const;
  let ring = ccw(simplifyRing(outline, 3.5));
  let y = eave;
  for (const [inset, share] of tiers) {
    const next = insetRing(ring, inset);
    const top = y + rise * share;
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length;
      const out = edgeWall(a, ring[j]!).out;
      kit.quad([[a[0], y, a[1]], [ring[j]![0], y, ring[j]![1]], [next[j]![0], top, next[j]![1]], [next[i]![0], top, next[i]![1]]],
        [out[0], 0.8, out[1]], COPPER);
    });
    ring = next;
    y = top;
  }
  kit.cap(ring, y, COPPER_DARK);
}

/** The first copper tier climbs 7.4 m over 3 m (see copperRoof), so the roof is this high a given distance in from the eave. */
const SLOPE = ((DUFF_HEIGHT.ridge - DUFF_HEIGHT.eave) * 0.55) / 3.0;

/**
 * A gabled copper dormer on the lower roof slope: a stone front with a tall window, a small pale gable and two copper
 * planes back to the ridge, with a cheek on each side. The ring the roof follows can sit a little inside the real wall,
 * so the front face starts a metre below where the slope should be (it never floats).
 */
function dormer(kit: Kit, wall: Wall, u: number, eave: number): void {
  const half = 1.25;
  const inset = 0.9;
  const base = eave + inset * SLOPE - 0.8;
  const eaveY = eave + 4.6;
  const apex = eave + 6.5;
  const at = (du: number, y: number, depth: number): At => {
    const [s, d] = onWall(wall, u + du, -depth);
    return [s, y, d];
  };
  const out: At = [wall.out[0], 0, wall.out[1]];
  kit.quad([at(-half, base, inset), at(half, base, inset), at(half, eaveY, inset), at(-half, eaveY, inset)], out, WALL);
  kit.window(wall, u, base + 1.3, eaveY - 0.35, 1.0, { lit: 0.4, frame: FRAME, surround: "#e0e4e8" });
  kit.triangle([at(-half, eaveY, inset), at(half, eaveY, inset), at(0, apex, inset)], out, TRIM);
  const back = inset + (apex - eave) / SLOPE - inset;
  for (const side of [-1, 1] as const) {
    kit.quad([at(side * half, eaveY, inset), at(0, apex, inset), at(0, apex, back), at(side * half, eaveY, back)], [side * wall.along[0], 1, side * wall.along[1]], COPPER_DARK);
    kit.triangle([at(side * half, base, inset), at(side * half, eaveY, inset), at(side * half, eaveY, (eaveY - eave) / SLOPE)], [side * wall.along[0], 0, side * wall.along[1]], COPPER_DARK);
  }
}

/**
 * The entrance bay on a long wall facing the street (south): a projecting stone bay with a pointed-arch door, a steep
 * stone gable over it and a copper ridge back into the roof, so the University Street front has a gabled centre.
 */
function entrance(kit: Kit, wall: Wall, u: number, eave: number): void {
  const half = 3.4;
  const depth = 2.2;
  const bay = ccw([onWall(wall, u - half, 0), onWall(wall, u + half, 0), onWall(wall, u + half, depth), onWall(wall, u - half, depth)]);
  kit.prism(bay, "ground", eave - 0.2, WALL, TRIM);
  const face: Wall = { origin: onWall(wall, 0, depth), along: wall.along, out: wall.out };
  portalDoor(kit, face, u, 2.4, 3.2, TRIM, FRAME);
  for (const du of [-1.9, 1.9]) opening(kit, face, u + du, 5.4, 8.6, 1.1, { lit: 0.45, frame: FRAME, surround: "#e0e4e8" });
  kit.slab(face, u - half, u + half, eave - 0.6, eave - 0.2, 0.2, TRIM);
  const rise = 6.2;
  kit.pediment(face, u - half, u + half, eave - 0.2, rise, 0.02, WALL, TRIM, 0.3);
  const at = (du: number, y: number, out: number): At => {
    const [s, d] = onWall(face, u + du, out);
    return [s, y, d];
  };
  for (const side of [-1, 1] as const) {
    kit.quad([at(side * half, eave - 0.2, 0.3), at(0, eave - 0.2 + rise, 0.3), at(0, eave - 0.2 + rise, -depth - 0.6), at(side * half, eave - 0.2, -depth - 0.6)],
      [side * wall.along[0], 1, side * wall.along[1]], COPPER);
  }
}

export const duff: Landmark = {
  name: "duff-medical",
  replaces: ["way/23815120"],
  build(kit) {
    kit.frame("duff-medical");
    const building = kit.world.buildings.find((b) => b.id === "way/23815120");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-388, -558]);
    const { eave, ridge, turret } = DUFF_HEIGHT;
    // The copper roof covers the whole plan, so the walls carry no flat lid of their own.
    kit.prism(outline, "ground", eave, WALL, null);
    kit.solid(outline, "ground", eave);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      kit.slab(wall, 0, wall.length, eave - 0.3, eave + 0.15, 0.28, TRIM);
      if (wall.length > 4) dentils(kit, wall, 0.3, wall.length - 0.3, eave - 0.75, TRIM, 1.0, 0.32, 0.28);
      const count = Math.max(1, Math.floor(wall.length / 3.7));
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        for (const [y0, y1] of [[1.2, 4.2], [5.4, 8.8], [10.0, 13.0]] as const) {
          opening(kit, wall, u, y0, y1, 1.35, { lit: 0.4, frame: FRAME, surround: "#e0e4e8", hood: "flat" });
        }
      }
    });
    outlineQuoins(kit, outline, 1, eave - 1.2, TRIM, 5);
    copperRoof(kit, outline, eave, ridge - eave);
    // The main front: the longest wall that faces south (University Street); its bay takes the middle.
    const ring0 = ccw(outline);
    const walls: (Wall & { length: number })[] = [];
    eachWall(ring0, (wall) => walls.push(wall));
    const front = walls.filter((w) => w.out[1] > 0.5).sort((a, b) => b.length - a.length)[0];
    if (front) entrance(kit, front, front.length / 2, eave);
    for (const wall of walls) {
      if (wall.length < 9) continue;
      const count = Math.floor((wall.length - 5) / 6.6) + 1;
      for (let i = 0; i < count; i++) {
        const u = count === 1 ? wall.length / 2 : 2.8 + (i * (wall.length - 5.6)) / (count - 1);
        if (wall === front && Math.abs(u - front.length / 2) < 5.6) continue;
        dormer(kit, wall, u, eave);
      }
    }
    // Corner turret: the outline corner nearest the north-east of the plan, moved inside the walls
    // (the old turret sat on the bounding-box corner, outside the real footprint).
    const ring = ccw(outline);
    const inner = insetRing(ring, 3.0);
    const cornerAt = ring.reduce((best, p, i) => (p[0] + p[1] > ring[best]![0] + ring[best]![1] ? i : best), 0);
    const [tx, tz] = inner[cornerAt]!;
    const drum = ngon(tx, tz, 2.6, 16);
    kit.prism(drum, "ground", turret - 5, WALL, TRIM);
    kit.solid(drum, "ground", turret - 5);
    eachWall(ccw(drum), (wall) => {
      if (wall.length < 1.2) return;
      opening(kit, wall, wall.length / 2, 5.5, 8.8, 0.95, { lit: 0.45, frame: FRAME });
      opening(kit, wall, wall.length / 2, 10.5, 13.8, 0.95, { lit: 0.4, frame: FRAME });
    });
    spire(kit, ngon(tx, tz, 2.8, 16), turret - 5, turret, COPPER_DARK);
  },
};
