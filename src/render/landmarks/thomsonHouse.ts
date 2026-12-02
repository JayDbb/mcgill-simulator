/**
 * Thomson House (David Thomson House, graduate students' society, McTavish Street), modelled by
 * hand as a symmetrical grey stone house: a raised ground floor, two storeys of stone-framed
 * windows, a two-column porch with a pediment on the entrance face (the face toward the steps
 * mapped at s = -298.4), a dentilled cornice, and a hip roof with dormers and chimneys.
 *
 * Plan: the OSM outline of way/165265063 (verified), a near-rectangle about 18 by 21 m. No
 * photograph was available: the style, roof, porch and every height are APPROXIMATE.
 */
import type { Kit, Paint, Wall } from "./kit.ts";
import { onWall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening } from "./stonework.ts";
import { dentils } from "./ornament.ts";

export const THOMSON_AXIS = [0.8192, 0.5736] as const;
export const THOMSON_HEIGHT = { eave: 10.2, ridge: 15.6 } as const;

const WALL: Paint = stone("greystone", "#e4dac6");
const TRIM: Paint = stone("smooth", "#ebe4d2");
const ROOF: Paint = { surface: "slate", color: "#c4bec2" };
const DECK: Paint = { surface: "flat" };
/** The porch is centred on the steps mapped at s = -298.4. */
const PORCH_S = -298.2;
const FRAME = "#4a453c";

/** A gabled dormer 1.8 m behind the eave line of `wall`. */
function dormer(kit: Kit, wall: Wall, u: number): void {
  const w2: Wall = { ...wall, origin: onWall(wall, 0, -1.8) };
  const y = THOMSON_HEIGHT.eave + 0.8;
  kit.slab(w2, u - 1, u + 1, y, y + 2.2, 0, TRIM, -3);
  kit.window(w2, u, y + 0.3, y + 1.9, 1.2, { surround: null, lit: 0.5, frame: FRAME });
  kit.pediment(w2, u - 1.2, u + 1.2, y + 2.2, 1.1, 0, ROOF, TRIM, 0.16);
}

export const thomsonHouse: Landmark = {
  name: "thomson-house",
  replaces: ["way/165265063"],
  build(kit: Kit) {
    kit.frame("thomson-house", THOMSON_AXIS);
    const building = kit.world.buildings.find((b) => b.id === "way/165265063");
    if (!building) return;
    const outline = kit.outline(building);
    kit.datum = kit.ground([-298, 130]);
    const { eave, ridge } = THOMSON_HEIGHT;
    kit.mass(outline, eave, WALL, DECK);
    eachWall(outline, (wall) => {
      if (wall.length < 3) return;
      const front = wall.out[1] < -0.7;
      kit.slab(wall, 0, wall.length, -1.5, 1.4, 0.22, TRIM);
      kit.slab(wall, 0, wall.length, 5.0, 5.3, 0.2, TRIM);
      kit.slab(wall, 0, wall.length, eave - 0.45, eave + 0.2, 0.45, TRIM);
      dentils(kit, wall, 0.3, wall.length - 0.3, eave - 0.85, TRIM, 0.5, 0.28, 0.25);
      const count = Math.max(1, Math.floor(wall.length / 3.4));
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        if (front && Math.abs(onWall(wall, u)[0] - PORCH_S) < 2.4) continue;
        const w = Math.min(1.3, wall.length / count - 1.3);
        opening(kit, wall, u, 1.9, 4.6, w, { lit: 0.5, frame: FRAME, surround: "#e0d8c4" });
        opening(kit, wall, u, 6.0, 9.1, w, { lit: 0.55, frame: FRAME, surround: "#e0d8c4" });
      }
    });
    // A pedimented porch on two columns, a door and a window above it, on the face toward the steps.
    const wall: Wall = { origin: [PORCH_S - 9, 130], along: [1, 0], out: [0, -1] };
    const mid = 9;
    kit.slab(wall, mid - 2.6, mid + 2.6, 1.4, 1.7, 2.6, TRIM);
    const porch: Wall = { ...wall, origin: onWall(wall, 0, 0.1) };
    opening(kit, porch, mid, 1.9, 4.6, 1.6, { lit: 0.85, opening: "portal", frame: FRAME, surround: "#e0d8c4" });
    opening(kit, wall, mid, 6.0, 9.1, 1.3, { lit: 0.55, frame: FRAME, surround: "#e0d8c4" });
    for (const side of [-1, 1]) {
      const [s, d] = onWall(wall, mid + side * 2.1, 2.3);
      kit.column(s, d, 0.28, 1.7, 5.9, "#ece5d3", 10);
    }
    kit.slab(wall, mid - 2.7, mid + 2.7, 5.9, 6.3, 2.7, TRIM);
    kit.pediment(wall, mid - 2.7, mid + 2.7, 6.3, 1.4, 2.6, WALL, TRIM, 0.2);
    dormer(kit, wall, mid - 4.2);
    dormer(kit, wall, mid + 4.2);
    kit.hipRoof(-307.2, -289.1, 129.8, 151.8, eave + 0.2, ridge - eave, ROOF);
    for (const s of [-301.5, -294.5]) kit.box(s - 0.6, s + 0.6, 138.4, 139.6, ridge - 1.6, ridge + 1.8, WALL);
  },
};
