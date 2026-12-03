/**
 * The McConnell Engineering Building (OSM way/112977926), modelled by hand: a tan stone slab
 * tower of full-height piers with a dark spandrel panel between the windows of each storey, a
 * lower wing round it, a triple-door entrance on the plaza side and concrete benches and
 * planters on the paving in front.
 *
 * Verified: the plan is the OSM outline. Its edges v3-v4-v5 meet at 91 degrees and are 21.4 m
 * and 38.2 m long, which is the proportion of a slab tower, so the tower is the rectangle on
 * those three corners. Approximated by eye from one Street View photograph (see
 * docs/provenance/landmark-references.json for the openly licensed ones): which part is the
 * tower, the 11 storeys, the bay rhythm, the wing height and which face carries the entrance.
 * The pack has one height for the whole outline (37 m), used for the tower. Not modelled:
 * the stone building behind (Macdonald Engineering has its own model), trees and lettering.
 */
import { KIND } from "../facades/geometry.ts";
import { ccw, onWall, rect, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { stone } from "./weather.ts";

export const MCCONNELL_HEIGHT = { lobby: 3.6, storey: 3, wing: 22.2, tower: 37 } as const;

/** OSM corners of the tower rectangle (local metres): v5, v4 and v3. */
const V5: P2 = [-80.7, -237.8];
const V4: P2 = [-49.6, -215.6];
const V3: P2 = [-37.2, -233];
/** World direction from v5 to v4, the +s axis of the model. */
const AXIS: P2 = [V4[0] - V5[0], V4[1] - V5[1]];

const WALL: Paint = stone("smooth", "#c9c5b9");
const PIER: Paint = stone("smooth", "#d0ccc0");
const TRIM: Paint = stone("smooth", "#bab6aa");
const SPANDREL: Paint = { surface: "smooth", color: "#6b7078", kind: KIND.bare };
const SOIL: Paint = { surface: "flat", color: "#3d3a33", kind: KIND.bare };
const CONCRETE: Paint = stone("concrete", "#8f8d86", 0.6);
const PAVING: Paint = { surface: "smooth", color: "#767880", kind: KIND.bare };
const CANOPY: Paint = { surface: "smooth", color: "#4a4d56", kind: KIND.bare };
const DECK: Paint = { surface: "flat" };
const FRAME = "#f0eee8";
const BAY = 4.4;

/**
 * Piers, spandrels and windows on one wall, from storey `first` to `last`, under `top`. The
 * stone behind them is drawn by the caller.
 */
function facade(kit: Kit, wall: Wall & { length: number }, first: number, last: number,
  top: number): void {
  const { lobby, storey } = MCCONNELL_HEIGHT;
  const count = Math.max(1, Math.round(wall.length / BAY));
  const width = wall.length / count;
  const low = first === 0 ? kit.footing([onWall(wall, 0), onWall(wall, wall.length)]) : lobby + first * storey;
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) * width;
    // A dark slate band per storey (windows are cut into it), pale stone between the storeys.
    for (let k = first; k <= last; k++) {
      const y = lobby + k * storey;
      if (y + 2.7 > top - 0.8) break;
      kit.panel(wall, u - width / 2 + 0.35, u + width / 2 - 0.35, y + 0.15, y + 2.7, 0.05, SPANDREL);
    }
    if (first === 0) opening(kit, wall, u, 0.4, lobby - 0.3, width - 1.0, { lit: 0.75, frame: FRAME });
    for (let k = first; k <= last; k++) {
      const y = lobby + k * storey;
      opening(kit, wall, u, y + 0.45, y + 2.35, width - 1.0, { lit: 0.45, frame: FRAME });
    }
  }
  for (let i = 0; i <= count; i++) {
    const u = Math.min(wall.length - 0.45, Math.max(0.45, i * width));
    kit.slab(wall, u - 0.35, u + 0.35, low, top + 0.6, 0.45, PIER);
  }
  kit.slab(wall, 0, wall.length, top - 0.8, top + 0.1, 0.3, TRIM);
}

export const mcconnell: Landmark = {
  name: "mcconnell-engineering",
  replaces: ["way/112977926"],
  build(kit) {
    kit.frame("mcconnell-engineering", AXIS);
    const outline = kit.outline(kit.world.buildings.find((b) => b.id === "way/112977926")!);
    kit.datum = kit.ground(kit.toFrame(V3));
    const { lobby, wing, tower } = MCCONNELL_HEIGHT;
    const [a, b, c] = [V5, V4, V3].map((p) => kit.toFrame(p)) as [P2, P2, P2];
    const slab = rect(Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(b[1], c[1]), Math.max(b[1], c[1]));
    const near = (p: P2, q: P2): boolean => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.6;
    // Wing: the whole outline, and the stone of the two tower faces up to the roof.
    kit.cap(outline, wing, DECK);
    kit.solid(outline, "ground", wing);
    kit.solid(slab, "ground", tower);
    kit.cap(slab, tower, DECK);
    // Roof plant: a stepped penthouse set back from the long faces (approximate size and place).
    const [s0, d0, d1] = [slab[0]![0], slab[0]![1], slab[2]![1]];
    kit.box(s0 + 5, s0 + 22, d0 + 5, d1 - 5, tower, tower + 3.2, WALL, DECK);
    kit.box(s0 + 9, s0 + 17, d0 + 7.5, d1 - 7.5, tower + 3.2, tower + 5.4, TRIM, DECK);
    // The widest wall of the wing faces the plaza: the entrance goes in the edge that closes the notch.
    let entrance = -1;
    let reach = 0;
    eachWall(outline, (wall, i) => {
      const [p, q] = [outline[i]!, outline[(i + 1) % outline.length]!];
      const towerFace = (near(p, a) && near(q, b)) || (near(p, c) && near(q, a)) || (near(p, b) && near(q, c)) ||
        (near(p, b) && near(q, a)) || (near(p, a) && near(q, c)) || (near(p, c) && near(q, b));
      const up = towerFace ? tower : wing;
      kit.panel(wall, 0, wall.length, kit.footing([p, q]), up, 0, WALL);
      if (wall.length < 3) return;
      facade(kit, wall, 0, towerFace ? 10 : 5, up);
      // The notch face: the one facing the plaza, nearest the tower's short side.
      const mid = onWall(wall, wall.length / 2);
      const gap = Math.hypot(mid[0] - c[0], mid[1] - c[1]);
      if (!towerFace && wall.length > 18 && (entrance < 0 || gap < reach)) [entrance, reach] = [i, gap];
    });
    // The tower's two inner sides rise out of the wing roof.
    const inner = ccw(slab);
    eachWall(inner, (wall, i) => {
      const [p, q] = [inner[i]!, inner[(i + 1) % inner.length]!];
      const onOutline = outline.some((o, k) => near(o, p) && near(outline[(k + 1) % outline.length]!, q)) ||
        outline.some((o, k) => near(o, q) && near(outline[(k + 1) % outline.length]!, p));
      if (onOutline || wall.length < 3) return;
      kit.panel(wall, 0, wall.length, wing - 0.1, tower, 0, WALL);
      facade(kit, wall, 6, 10, tower);
    });
    eachWall(outline, (wall, i) => {
      if (i !== entrance) return;
      const mid = wall.length / 2;
      // Triple doors in a lit lobby front under a flat canopy.
      for (const du of [-1.6, 0, 1.6]) opening(kit, wall, mid + du, 0.1, 2.9, 1.3, { lit: 0.95, opening: "portal" });
      kit.slab(wall, mid - 3.6, mid + 3.6, lobby - 0.2, lobby + 0.4, 2.2, CANOPY);
      // Paving, concrete benches and planters on the plaza in front of the entrance.
      const at = (u: number, out: number): P2 => onWall(wall, u, out);
      const pad = [at(mid - 11, 1), at(mid + 11, 1), at(mid + 11, 15), at(mid - 11, 15)];
      kit.cap(ccw(pad), 0.04, PAVING);
      kit.paved(ccw(pad));
      const block = (u0: number, u1: number, o0: number, o1: number, top: number, side: Paint, lid: Paint): void => {
        const poly = ccw([at(u0, o0), at(u1, o0), at(u1, o1), at(u0, o1)]);
        // Street furniture below the climb height: drawn, not collided, so nothing snags the walk.
        kit.prism(poly, 0.04, top, side, lid);
      };
      for (const [du, out] of [[-4.5, 8], [0, 10.5], [4.5, 8], [-8, 12.5], [8, 12.5]] as const) {
        block(mid + du - 1.2, mid + du + 1.2, out - 0.4, out + 0.4, 0.45, CONCRETE, CONCRETE);
      }
      block(mid - 10.5, mid - 5.5, 3.2, 4.4, 0.55, CONCRETE, SOIL);
      block(mid + 5.5, mid + 10.5, 3.2, 4.4, 0.55, CONCRETE, SOIL);
    });
  },
};
