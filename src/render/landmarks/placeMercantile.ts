/**
 * Place Mercantile, modelled by hand: a blue-glass curtain-wall tower (narrow dark mullion lines
 * and darker blue spandrel bands) on a low dark-stone base, with a stepped glass crown.
 *
 * Verified: the OSM outline (32-point, faceted) and height (~92 m) of way/264540705.
 * Approximated: the blue tint, mullion spacing, the crown step and the storey count. No lettering.
 */
import { bare, downtownTower } from "./downtownTower.ts";

const SPANDREL = bare("#3a5674");
const MULLION = bare("#27384c");

export const placeMercantile = downtownTower({
  name: "place-mercantile",
  id: "way/264540705",
  roof: 92,
  podium: 7,
  podiumWall: { surface: "smooth", color: "#5d5b58" },
  podiumGlass: bare("#2c4058"),
  trim: bare("#4c5a68"),
  podiumPier: { width: 1.4, spacing: 40 },
  storey: 3.7,
  tiers: [
    { to: 0.8, scale: 0.98, wall: SPANDREL, glass: bare("#5a86b2"), strip: [0.7, 2.9],
      mullion: { paint: MULLION, spacing: 4.4 } },
    { to: 1, scale: 0.84, wall: SPANDREL, glass: bare("#6a96c0"), strip: [0.7, 2.9],
      mullion: { paint: MULLION, spacing: 4.4 } },
  ],
  // Glass crown: a lit blue lantern under a low pyramid, no plant box.
  crown: [{ scale: 0.6, height: 5, paint: bare("#355372"), roof: { height: 6, paint: bare("#4a6a8c") } }],
});
