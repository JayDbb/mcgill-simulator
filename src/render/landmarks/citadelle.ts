/**
 * Residence La Citadelle, modelled by hand: a pale white tower with dense vertical pier
 * strips between narrow window columns, on a tall glazed podium. Lettering, hotel logos and
 * flags are left out.
 *
 * Plan: the OSM outline of way/340072817. Openly licensed photograph
 * (docs/provenance/landmark-references.json) shows the Sherbrooke street face; other sides
 * and exact floor count are guesses (pack height ~72 m).
 */
import { bare, downtownTower } from "./downtownTower.ts";

const WHITE = bare("#e8e6e0");
const PIER = bare("#f2f0ea");
const GLASS = bare("#4a5a68");

export const citadelle = downtownTower({
  name: "la-citadelle",
  id: "way/340072817",
  roof: 71.7,
  podium: 9,
  podiumWall: WHITE,
  podiumGlass: GLASS,
  trim: bare("#d8d4cc"),
  storey: 3.2,
  tiers: [
    {
      to: 0.92, scale: 0.98, wall: WHITE, glass: GLASS, strip: [0.55, 2.75], columns: true,
      pier: { paint: PIER, spacing: 3.4, width: 0.85, depth: 0.35 },
    },
    {
      to: 1, scale: 0.9, wall: WHITE, glass: GLASS, strip: [0.55, 2.75], columns: true,
      pier: { paint: PIER, spacing: 3.4, width: 0.85, depth: 0.35 },
    },
  ],
  // A wide pale parapet crown, a glazed terrace lantern and a slim mast: no louvre box (2001), ribs (2020) or pyramid (Mercantile).
  crown: [
    { scale: 0.9, height: 1.8, paint: PIER },
    { scale: 0.62, height: 3.6, paint: WHITE, glass: GLASS },
    { scale: 0.1, height: 9, paint: bare("#c9c6bf") },
  ],
});
