/**
 * 2001 University, modelled by hand: a warm-grey precast tower whose deep ribbon windows are
 * crossed by wide pale piers (a strong vertical grid, unlike its banded neighbour 2020
 * University), one setback near the top, on a darker stone podium.
 *
 * Verified: the OSM outline and height (~80 m) of way/81043163. Approximated: cladding colour,
 * pier spacing, the single setback height and the storey count. No lettering, no signs.
 */
import { bare, downtownTower } from "./downtownTower.ts";

const PRECAST = bare("#9d9588");
const PIER = bare("#b8afa0");

export const university2001 = downtownTower({
  name: "university-2001",
  id: "way/81043163",
  roof: 80,
  podium: 8,
  podiumWall: { surface: "smooth", color: "#807a70" },
  podiumGlass: bare("#2f3238"),
  trim: bare("#a39b8d"),
  storey: 3.8,
  tiers: [
    { to: 0.8, scale: 0.96, wall: PRECAST, glass: bare("#3b3d40"), strip: [0.9, 3.0],
      pier: { paint: PIER, spacing: 5.8, width: 1.5, depth: 0.45 } },
    { to: 1, scale: 0.84, wall: PRECAST, glass: bare("#3b3d40"), strip: [0.9, 3.0],
      pier: { paint: PIER, spacing: 5.8, width: 1.5, depth: 0.45 } },
  ],
  plant: { scale: 0.4, height: 6, paint: bare("#85857f") },
});
