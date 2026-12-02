/**
 * Chancellor Day Hall (Faculty of Law, 3644 Peel Street; the former James Ross house, Bruce Price,
 * 1892) with its 1960s precast concrete wing, modelled by hand: a rock-faced stone mansion with
 * round-arched windows, a gabled entrance porch, a conical corner turret and a steep hip roof,
 * joined to a plain pale concrete block with ribbon windows.
 *
 * Plan: the OSM outline of way/340258402 (verified), cut at d = 284 into the house (south) and the
 * wing (north). WHICH part is the old house, where its door stands and every height and roof
 * shape are APPROXIMATE: no photograph was available, only the architect, date and style from
 * McGill's own pages.
 */
import { ccw, type Kit, type P2, type Paint, type Wall } from "./kit.ts";
import { stone } from "./weather.ts";
import type { Landmark } from "./landmark.ts";
import { eachWall, opening, roundArch } from "./stonework.ts";
import { cornerTurret, dentils } from "./ornament.ts";

export const CHANCELLOR_AXIS = [0.8192, 0.5736] as const;
export const CHANCELLOR_HEIGHT = { eave: 10.4, ridge: 16.2, wing: 24.5 } as const;

/** The old house: the southern part of the outline, cut across at d = 284. */
const HOUSE: readonly P2[] = [
  [-303.2, 269], [-300.1, 266.7], [-297.3, 266.6], [-297.3, 262.9], [-293, 262.9], [-293, 260.7], [-287.6, 260.7],
  [-287.6, 263.4], [-281.6, 263.3], [-281.4, 264.9], [-280.1, 267.4], [-278.8, 267.5], [-278.3, 268.8], [-277.5, 270],
  [-277.3, 276], [-276.6, 275.9], [-276.6, 284.3], [-302.9, 284.3], [-302.9, 271],
];
/** The 1960s wing: the rest of the outline. */
const WING: readonly P2[] = [
  [-302.9, 284.3], [-276.6, 284.3], [-270.7, 284.3], [-270.5, 293], [-289.5, 293.3], [-289.6, 297.8], [-279.2, 297.3],
  [-279.3, 300.7], [-272.9, 300.5], [-272.6, 320.5], [-279.8, 321], [-279.7, 323.9], [-288.4, 323.7], [-298, 324.2],
  [-298.1, 321.1], [-304.5, 321.4], [-304.5, 308.3], [-304.6, 300.5], [-298.1, 300.5], [-298.1, 298.2], [-291.3, 298.1],
  [-291.3, 288.5], [-295.9, 288.5], [-295.9, 283.3],
];

const WALL: Paint = stone("greystone", "#eadfca");
const TRIM: Paint = stone("smooth", "#e2d6bd");
const ROOF: Paint = { surface: "slate", color: "#c7c1c4" };
const DECK: Paint = { surface: "flat" };
const CONCRETE: Paint = stone("concrete", "#d9d6cf");
const BAND: Paint = stone("smooth", "#bdbab2");
const FRAME = "#4b463d";
const GLASS = "#3d4650";

function house(kit: Kit): void {
  const { eave, ridge } = CHANCELLOR_HEIGHT;
  const ring = ccw(HOUSE);
  kit.mass(ring, eave, WALL, DECK);
  eachWall(ring, (wall) => {
    if (wall.length < 3) return;
    kit.slab(wall, 0, wall.length, -1.5, 0.9, 0.2, TRIM);
    kit.slab(wall, 0, wall.length, 4.2, 4.5, 0.22, TRIM);
    kit.slab(wall, 0, wall.length, eave - 0.5, eave + 0.2, 0.5, TRIM);
    if (wall.length > 5) dentils(kit, wall, 0.3, wall.length - 0.3, eave - 0.9, TRIM, 0.5, 0.3, 0.3);
    const count = Math.max(1, Math.floor(wall.length / 3.6));
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.5) * wall.length) / count;
      const w = Math.min(1.4, wall.length / count - 1.2);
      roundArch(kit, wall, u, 0.9, 3.0, w, TRIM, { lit: 0.5, frame: FRAME });
      roundArch(kit, wall, u, 4.9, 7.6, w, TRIM, { lit: 0.55, frame: FRAME });
    }
  });
  // The entrance: the 5.4 m bay that juts out of the face at d = 260.7 (it faces -d, toward the
  // campus slope) carries a wide round arch under a gable.
  const bay: Wall = { origin: [-293, 260.7], along: [1, 0], out: [0, -1] };
  roundArch(kit, bay, 2.7, 0.5, 3.6, 3.0, TRIM, { lit: 0.85, opening: "portal", frame: FRAME });
  kit.pediment(bay, -0.4, 5.8, eave + 0.2, 2.6, 0.2, WALL, TRIM, 0.3);
  // Corner turret on the west corner and a hip roof over the rest.
  cornerTurret(kit, [-301.6, 269.4], 2.0, 5.4, eave + 0.2, WALL, ROOF, TRIM, ridge + 3.2, 12);
  kit.hipRoof(-303.2, -276.6, 263.3, 284.3, eave + 0.2, ridge - eave, ROOF);
  // Chimneys.
  for (const s of [-291, -283]) kit.box(s - 0.6, s + 0.6, 273.2, 274.4, ridge - 2, ridge + 1.8, WALL);
}

function wing(kit: Kit): void {
  const top = CHANCELLOR_HEIGHT.wing;
  const ring = ccw(WING);
  kit.mass(ring, top, CONCRETE, DECK);
  eachWall(ring, (wall) => {
    if (wall.length < 6) return;
    kit.slab(wall, 0, wall.length, top - 0.6, top + 0.4, 0.3, BAND);
    const storeys = 6;
    const h = (top - 1) / storeys;
    for (let k = 0; k < storeys; k++) {
      const y0 = 1 + k * h;
      if (k % 2 === 0) kit.slab(wall, 0, wall.length, y0 - 0.2, y0 + 0.15, 0.12, BAND);
      const count = Math.max(1, Math.floor(wall.length / 3.6));
      for (let i = 0; i < count; i++) {
        const u = ((i + 0.5) * wall.length) / count;
        opening(kit, wall, u, y0 + 0.9, y0 + h - 0.8, Math.min(1.6, wall.length / count - 0.7), { lit: 0.4, frame: GLASS });
      }
    }
  });
}

export const chancellorDay: Landmark = {
  name: "chancellor-day-hall",
  replaces: ["way/340258402"],
  build(kit) {
    kit.frame("chancellor-day-hall", CHANCELLOR_AXIS);
    if (!kit.world.buildings.some((b) => b.id === "way/340258402")) return;
    kit.datum = kit.ground([-290, 272]);
    house(kit);
    wing(kit);
  },
};
