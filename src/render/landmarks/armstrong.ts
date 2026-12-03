/**
 * Donald E. Armstrong Building (FEAT-215.15), 3420 McTavish, hand-built as a block of pale grey
 * ashlar in long courses. Its street front is the south edge of the footprint (frame d = 123), which
 * faces the paved McTavish street and runs on from the old stone row (3430-3438 McTavish) that stands to
 * its west. Seen from the street, right to left: a plain stone pier with a round window above another,
 * a recessed four-door entrance under a flat canopy with a glazed band over it, one tall window on the top
 * storey, a stone pier, and a glass-and-teal bay in three bands; then a dark metal parapet cap.
 *
 * Plan: the OSM outline of way/30176570 (verified). Heights and bay positions are read from one
 * owner-supplied street photograph (private, not in the repo; see landmark-references.json); only its
 * front shows, so the other faces are APPROXIMATE (coursed stone with a window rhythm). No sign, logo,
 * crest or lettering is modelled, and the red canopy band is a plain dark steel one.
 */
import type { Landmark } from "./landmark.ts";
import { edgeWall, type Kit, type Paint, type Wall } from "./kit.ts";
import { eachWall, opening } from "./stonework.ts";
import { stone } from "./weather.ts";

export const ARMSTRONG_AXIS = [0.8192, 0.5736] as const;
export const ARMSTRONG_HEIGHT = { roof: 13.0, canopy: 3.9 } as const;

const WALL: Paint = stone("smooth", "#b4b2ac", 0.3, 1.05);
const PIER: Paint = stone("smooth", "#bcbab4", 0.3, 1.05);
const JOINT: Paint = { surface: "smooth", color: "#7d7b76" };
const CAP: Paint = { surface: "flat", color: "#4a4d52" };
const TEAL: Paint = { surface: "smooth", color: "#6b8f8b" };
const STEEL: Paint = { surface: "smooth", color: "#a3abb1" };
const DECK: Paint = { surface: "flat", color: "#6e6b66" };
const FRAME = "#aab2b8";

/** The street front, drawn from its west end (the old stone row) eastwards. */
const FRONT = edgeWall([-43.4, 123], [-13.6, 123]);

/** Long horizontal courses: one thin darker strip per 0.9 m. */
function courses(kit: Kit, wall: Wall, u0: number, u1: number, y0: number, y1: number): void {
  let row = 0;
  for (let y = y0; y < y1; y += 0.9, row++) {
    kit.panel(wall, u0, u1, y, y + 0.04, 0.03, JOINT);
    // Staggered vertical joints: large blocks, about 2.2 m long.
    for (let u = u0 + 1.1 + (row % 2) * 1.1; u < u1 - 0.3; u += 2.2) kit.panel(wall, u, u + 0.04, y, Math.min(y1, y + 0.9), 0.03, JOINT);
  }
}

function streetFront(kit: Kit): void {
  const { roof, canopy } = ARMSTRONG_HEIGHT;
  const wall = FRONT;
  const L = wall.length;
  const top = roof - 0.5;
  // Stone coursing on the plain parts: right pier, centre pier, the wall above the glazing, the return.
  courses(kit, wall, 0.2, 3.5, 0.9, top);
  courses(kit, wall, 11.8, 16.4, 0.9, top);
  courses(kit, wall, 3.5, 11.8, 11.0, top);
  courses(kit, wall, 16.4, 20.2, 11.0, top);
  courses(kit, wall, 20.2, L - 0.2, 0.9, top);
  // Piers stand slightly proud of the wall.
  kit.slab(wall, 0.2, 3.5, 0, top, 0.3, PIER);
  kit.slab(wall, 11.8, 16.4, 0, top, 0.3, PIER);
  // Entrance bay: four doors under the canopy, a glazed band above.
  kit.panel(wall, 4.7, 11.8, 0.1, 7.2, 0.05, STEEL);
  for (let i = 0; i < 4; i++) {
    const u = 5.6 + i * 1.75;
    kit.window(wall, u, 0.15, canopy - 0.2, 1.55, { lit: 0.55, surround: null, frame: FRAME });
  }
  kit.window(wall, 8.25, 4.6, 7.0, 6.8, { lit: 0.3, surround: null, frame: FRAME });
  kit.slab(wall, 4.5, 12.0, canopy, canopy + 0.4, 1.6, STEEL);
  kit.slab(wall, 3.5, 4.7, 0, 7.2, 0.3, PIER);
  // One tall window on the top storey above the entrance.
  kit.window(wall, 8.25, 7.9, 11.0, 2.7, { lit: 0.45, surround: "#f2efe8", frame: FRAME });
  // Two round windows in the right pier.
  for (const y of [10.5, 6.8]) {
    kit.panel(wall, 1.05, 2.55, y - 0.75, y + 0.75, 0.34, { surface: "smooth", color: "#f2efe8" });
    kit.disc(wall, 1.8, y, 0.55, 0.37, { surface: "smooth", color: "#8d8f90" });
    kit.disc(wall, 1.8, y, 0.42, 0.4, { surface: "smooth", color: "#3f5866" });
  }
  // Glass bay: three bands of glass between teal spandrels, in thin steel frames.
  kit.panel(wall, 16.4, 20.2, 0.5, 11.0, 0.12, TEAL);
  const bands: [number, number][] = [[0.9, 3.4], [4.6, 7.5], [8.2, 10.9]];
  for (const [y0, y1] of bands) {
    kit.window(wall, 18.3, y0, y1, 3.5, { lit: 0.5, surround: null, frame: FRAME });
    kit.slab(wall, 16.3, 20.3, y1, y1 + 0.2, 0.22, STEEL);
  }
  kit.slab(wall, 16.3, 20.3, 0.4, 0.8, 0.22, STEEL);
  // Parapet cap.
  kit.slab(wall, 0, L, roof - 0.5, roof + 0.25, 0.35, CAP);
}

export const armstrong: Landmark = {
  name: "armstrong",
  replaces: ["way/30176570"],
  build(kit) {
    kit.frame("armstrong", ARMSTRONG_AXIS);
    const building = kit.world.buildings.find((b) => b.id === "way/30176570");
    if (!building) return;
    const outline = kit.outline(building);
    const mid = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const, [0, 0] as const);
    kit.datum = kit.ground([mid[0], mid[1]]);
    const { roof } = ARMSTRONG_HEIGHT;
    kit.mass(outline, roof, WALL, DECK);
    streetFront(kit);
    eachWall(outline, (wall) => {
      if (wall.length < 3 || (wall.out[1] < -0.9 && wall.length > 20)) return;
      courses(kit, wall, 0.2, wall.length - 0.2, 0.9, roof - 0.5);
      const n = Math.max(1, Math.floor(wall.length / 4.2));
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) * wall.length) / n;
        const w = Math.min(1.8, wall.length / n - 1.2);
        opening(kit, wall, u, 1.0, 3.4, w, { lit: 0.35, frame: FRAME });
        opening(kit, wall, u, 4.6, 7.8, w, { lit: 0.4, frame: FRAME, surround: "#b9b5ad" });
        opening(kit, wall, u, 8.8, 11.6, w, { lit: 0.4, frame: FRAME, surround: "#b9b5ad" });
      }
      kit.slab(wall, 0, wall.length, roof - 0.5, roof + 0.25, 0.3, CAP);
    });
  },
};
