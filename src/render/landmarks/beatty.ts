/**
 * Beatty Hall / Maison Holt (1266 Avenue des Pins), modelled by hand: ashlar limestone,
 * a central projecting porch bay with columns and an arched upper window, three main
 * storeys under a stone attic colonnade and flat parapet. Lettering is left out.
 *
 * Plan: the OSM outline of way/343727135. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the Pins front; other sides and
 * heights are guesses (pack height ~23 m; OSM building:levels 4).
 *
 * Frame: +s along the Pins face (NE→SW); street at +d. Building plan is −d.
 * On the review pose, +s reads left on screen, so Commons left→right is high u → low u
 * on FRONT (which runs high-s → low-s).
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type Paint, type Wall } from "./kit.ts";
import { footed } from "./footings.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";

export const BEATTY_HEIGHT = {
  lobby: 4.8, storey: 3.7, storeys: 2, eave: 15.8, attic: 19.6, parapet: 22.4,
} as const;

const AXIS: readonly [number, number] = [16.23, 10.73];
const ORIGIN: readonly [number, number] = [-664.52, 199.79];
/** Runs high-s → low-s so out = +d toward the street. */
const FRONT = edgeWall([19.46, 0], [0, 0]);

const WALL: Paint = stone("greystone", "#c8c2b6");
const TRIM: Paint = stone("smooth", "#ddd6ca");
const DECK: Paint = { surface: "flat", color: "#8a8680" };
const IRON: Paint = { surface: "smooth", color: "#1a1c20", kind: KIND.bare };
const GLASS: Paint = { surface: "smooth", color: "#101218", kind: KIND.bare };
const FRAME = "#2e2c28";

type LongWall = Wall & { length: number };

function isFront(wall: LongWall): boolean {
  return wall.length > 16 && Math.abs(wall.origin[1]!) < 1.5;
}

export const beatty: Landmark = {
  name: "beatty-hall",
  replaces: ["way/343727135"],
  build(kit) {
    kit.frame("beatty-hall", AXIS, 0, ORIGIN);
    const building = kit.world.buildings.find((b) => b.id === "way/343727135");
    if (!building) return;
    const outline = kit.outline(building);
    const centre = outline.reduce(
      (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const,
      [0, 0] as const,
    );
    kit.datum = kit.ground(centre);
    const { lobby, storey, storeys, eave, attic, parapet } = BEATTY_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);

    eachWall(outline, (wall) => {
      if (wall.length < 2.5) return;
      const front = isFront(wall);
      const bays = front ? 5 : Math.max(1, Math.floor(wall.length / 4.5));
      const bayW = wall.length / bays;
      for (let i = 0; i < bays; i++) {
        const u = (i + 0.5) * bayW;
        if (front && i === 2) continue;
        opening(kit, wall, u, 0.9, lobby - 0.4, Math.min(1.7, bayW - 0.85), {
          lit: 0.4, frame: FRAME, surround: "#ddd6ca", hood: "flat",
        });
        for (let k = 0; k < storeys; k++) {
          const y0 = lobby + k * storey + 0.4;
          const y1 = lobby + (k + 1) * storey - 0.45;
          opening(kit, wall, u, y0, y1, Math.min(1.55, bayW - 0.9), {
            lit: 0.35, frame: FRAME, surround: "#ddd6ca", hood: "flat",
          });
        }
      }
      kit.slab(wall, 0, wall.length, eave - 0.35, eave + 0.25, 0.5, TRIM);
    });

    const L = FRONT.length;
    const mid = L * 0.5;
    const bayPoly = (depth: number) => ccw([
      onWall(FRONT, L * 0.34, -0.05),
      onWall(FRONT, L * 0.66, -0.05),
      onWall(FRONT, L * 0.66, depth),
      onWall(FRONT, L * 0.34, depth),
    ]);
    // Tall columned porch with a LIGHT rectangular door (never an arch).
    const porchTop = lobby + 1.1;
    kit.prism(bayPoly(4.4), footed(kit, bayPoly(4.4), 0.05), porchTop, WALL, TRIM, WALL);
    const porchFace: Wall = { ...FRONT, origin: onWall(FRONT, 0, 4.4) };
    kit.slab(porchFace, mid - 2.2, mid - 1.3, 0.1, porchTop - 0.2, 0.95, TRIM);
    kit.slab(porchFace, mid + 1.3, mid + 2.2, 0.1, porchTop - 0.2, 0.95, TRIM);
    // Pale door panel — not a dark void that reads as an arched portal.
    kit.panel(porchFace, mid - 1.2, mid + 1.2, 0.5, porchTop - 0.35, 0.2, TRIM);
    kit.slab(porchFace, mid - 1.35, mid + 1.35, 0.35, 0.55, 0.35, TRIM);
    kit.slab(porchFace, mid - 2.7, mid + 2.7, porchTop - 0.2, porchTop + 0.25, 1.5, TRIM);

    // Piano-nobile round-head sitting on the porch roof (Commons signature).
    const sill = porchTop + 0.4;
    const spring = sill + 2.6;
    const archTop = spring + 2.1;
    kit.prism(bayPoly(3.6), porchTop + 0.05, archTop + 0.5, WALL, TRIM, WALL);
    const face: Wall = { ...FRONT, origin: onWall(FRONT, 0, 3.6) };
    const half = 1.7;
    kit.panel(face, mid - half - 0.6, mid + half + 0.6, sill - 0.15, spring + half + 0.7, 0.2, TRIM);
    roundArch(kit, face, mid, sill, spring, half * 2, TRIM, {
      lit: 0.35, frame: FRAME, surround: "#ddd6ca",
    });
    kit.halfDisc(face, mid, spring, half + 0.75, 0.3, TRIM, 14);
    kit.halfDisc(face, mid, spring, half + 0.3, 0.38, GLASS, 14);
    kit.slab(face, mid - half - 0.55, mid + half + 0.55, spring - 0.12, spring + 0.25, 0.55, TRIM);
    kit.slab(face, mid - 3.0, mid + 3.0, archTop, archTop + 0.45, 0.95, TRIM);

    // Upper bay is blank stone under the main attic colonnade (no triple window).
    kit.prism(bayPoly(2.2), archTop + 0.4, eave - 0.05, WALL, TRIM, WALL);

    kit.prism(outline, eave, attic, WALL, DECK, WALL);
    kit.solid(outline, eave, attic);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const front = isFront(wall);
      const slots = front ? 8 : Math.max(2, Math.floor(wall.length / 2.6));
      const w = wall.length / slots;
      for (let i = 0; i < slots; i++) {
        const u = (i + 0.5) * w;
        if (front && Math.abs(u - wall.length * 0.5) < 2.2) continue;
        if (front) {
          kit.slab(wall, u - 0.5, u - 0.12, eave + 0.3, attic - 0.3, 0.22, TRIM);
          kit.slab(wall, u + 0.12, u + 0.5, eave + 0.3, attic - 0.3, 0.22, TRIM);
          opening(kit, wall, u - 0.31, eave + 0.4, attic - 0.4, 0.32, {
            lit: 0.2, frame: FRAME, surround: null,
          });
          opening(kit, wall, u + 0.31, eave + 0.4, attic - 0.4, 0.32, {
            lit: 0.2, frame: FRAME, surround: null,
          });
        } else {
          opening(kit, wall, u, eave + 0.45, attic - 0.45, Math.min(1.1, w - 0.7), {
            lit: 0.2, frame: FRAME, surround: "#ddd6ca", hood: "flat",
          });
        }
      }
      kit.slab(wall, 0, wall.length, attic - 0.2, attic + 0.35, 0.45, TRIM);
    });
    kit.prism(outline, attic, parapet, WALL, DECK, WALL);
    kit.slab(FRONT, 0.3, L - 0.3, 0.05, 1.2, 3.6, IRON);
  },
};
