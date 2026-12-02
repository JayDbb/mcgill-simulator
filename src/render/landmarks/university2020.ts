/**
 * 2020 University (Tour Intact), modelled by hand: a pale concrete tower of full-height dark window
 * columns between light ribs (vertical, unlike its banded neighbours), stepping in twice toward a
 * lantern crown and plant box, on a glazed podium.
 *
 * Verified: the OSM outline and height (~102 m) of way/21343738. Approximated: everything else,
 * from public knowledge of a 1970s-80s banded tower (no photo of this face): the setback heights,
 * colours and storey count. No lettering, no signs.
 */
import { bare, downtownTower } from "./downtownTower.ts";

const CONCRETE = bare("#d4d0c6");
const RIB = bare("#e7e3d9");
const RIBBED = { paint: RIB, spacing: 4.4, width: 0.9, depth: 0.16, flat: true };

export const university2020 = downtownTower({
  name: "university-2020",
  id: "way/21343738",
  roof: 102,
  podium: 9,
  podiumWall: { surface: "smooth", color: "#b4b0a6" },
  podiumGlass: bare("#2f3a46"),
  trim: bare("#dad6cc"),
  podiumPier: { width: 0.9, spacing: 12 },
  storey: 3.9,
  tiers: [
    { to: 0.66, scale: 0.95, wall: CONCRETE, glass: bare("#46515e"), strip: [1.3, 3.1], pier: RIBBED, columns: true },
    { to: 1, scale: 0.74, wall: CONCRETE, glass: bare("#3e4a58"), strip: [1.3, 3.1], pier: RIBBED, columns: true },
  ],
  // A stepped top of pale concrete: two shrinking floors of plant, then a small box.
  crown: [{ scale: 0.5, height: 4, paint: RIB }, { scale: 0.34, height: 4, paint: CONCRETE }],
  plant: { scale: 0.2, height: 5, paint: bare("#a4a49f") },
});
