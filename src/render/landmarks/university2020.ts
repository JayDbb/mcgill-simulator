/**
 * 2020 University, modelled by hand: a pale office tower of continuous ribbon windows between
 * light spandrel bands, stepping in twice toward a plant box, on a grey stone podium.
 *
 * Verified: the OSM outline and height (~102 m) of way/21343738. Approximated: everything else,
 * from public knowledge of a 1970s-80s banded tower (no photo of this face): the setback heights,
 * colours and storey count. No lettering, no signs.
 */
import { bare, downtownTower } from "./downtownTower.ts";

const SPANDREL = bare("#c3c2bb");

export const university2020 = downtownTower({
  name: "university-2020",
  id: "way/21343738",
  roof: 102,
  podium: 9,
  podiumWall: { surface: "smooth", color: "#9b9890" },
  podiumGlass: bare("#3a4654"),
  trim: bare("#aeaca4"),
  storey: 3.9,
  tiers: [
    { to: 0.62, scale: 0.95, wall: SPANDREL, glass: bare("#566678"), strip: [1.3, 3.1] },
    { to: 0.84, scale: 0.8, wall: SPANDREL, glass: bare("#566678"), strip: [1.3, 3.1] },
    { to: 1, scale: 0.62, wall: SPANDREL, glass: bare("#4c5c6e"), strip: [1.3, 3.1] },
  ],
  plant: { scale: 0.32, height: 7, paint: bare("#8c8d90") },
});
