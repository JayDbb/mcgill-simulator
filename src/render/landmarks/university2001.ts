/**
 * 2001 University, modelled by hand: a warm-grey precast tower whose deep ribbon windows are
 * crossed by wide pale piers (a strong vertical grid, unlike its banded neighbour 2020
 * University), one setback and a dark louvred crown screen, on a solid stone podium with narrow glazed bays.
 *
 * Verified: the OSM outline and height (~80 m) of way/81043163. Approximated: cladding colour,
 * pier spacing, the single setback height and the storey count. No lettering, no signs.
 */
import { bare, downtownTower } from "./downtownTower.ts";

const PRECAST = bare("#8d857a");
const PIER = bare("#b3a794");

export const university2001 = downtownTower({
  name: "university-2001",
  id: "way/81043163",
  roof: 80,
  podium: 8,
  podiumWall: { surface: "smooth", color: "#6c675f" },
  podiumGlass: bare("#2a2c30"),
  trim: bare("#968c7c"),
  podiumGlassTop: 4.4,
  podiumPier: { width: 2.2, spacing: 12 },
  storey: 3.8,
  tiers: [
    { to: 0.82, scale: 0.97, wall: PRECAST, glass: bare("#35373a"), strip: [1.0, 2.8],
      pier: { paint: PIER, spacing: 6.8, width: 1.9, depth: 0.9 } },
    { to: 1, scale: 0.8, wall: PRECAST, glass: bare("#35373a"), strip: [1.0, 2.8],
      pier: { paint: PIER, spacing: 6.8, width: 1.9, depth: 0.9 } },
  ],
  // Set-back crown: a dark louvred mechanical screen under a flat parapet cap.
  crown: [{ scale: 0.62, height: 7, paint: bare("#4b453d") }],
});
