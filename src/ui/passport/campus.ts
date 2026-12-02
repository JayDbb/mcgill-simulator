import type { WorldData } from "../../world/types.ts";
import { buildPlaces, type Place } from "../wayfinding/places.ts";

/**
 * Which of the pack's named places belong to the Campus passport.
 *
 * The pack names 128 places (123 buildings and 5 areas), many of them downtown towers, hotels and shops that
 * are not McGill. A place counts when ANY of these holds, using only data already in the pack:
 *   1. it is a hero landmark (its id is replaced by a hand-built landmark);
 *   2. it is a named area (parks, quad, fields: "green" or "pitch");
 *   3. its building archetype in the pack is "academic";
 *   4. its name says it is McGill's ("McGill" in the name, e.g. "Sherbrooke 688 (McGill University)");
 *   5. its id is in CAMPUS_EXTRA_IDS below.
 * Anything named "... High School" is dropped even when tagged academic: it is not a McGill school.
 *
 * Dropped (archetype commercial, residential or civic, or untagged and not on the list), by name:
 *   Shops, offices, hotels, towers: 2001 University, 2020 University, BMO Nesbitt Burns Wealth Management,
 *     Best Western Ville Marie, Centre Eaton, Complexe les Ailes, Delta Hotels by Marriott Montreal,
 *     Dominion Square Building, Édifice Hermes, Hotel Le Germain Montréal, Hôtel Omni Mont-Royal, InterDigital Ltee,
 *     L'Appartement Hôtel, Le 500, Le St Martin, Les Cours Mont-Royal, Maison Alcan, Maison Manuvie, Nike,
 *     Place Mercantile, Place Montréal Trust, Tour Banque Laurentienne, Tour Bell Média, Tour BNP, Tour KPMG,
 *     La Tour Union.
 *   Private housing: A Student Residence, Beatty Hall, Campus1MTL, Carlton Towers, Chateau Stanley,
 *     Chateaux Concord, Greenbriar Apartments, La Citadelle, Le Cartier, Le Parc, Le Peterson,
 *     LUNA Apartments Urbain, Plaza Drummond, Residence Carrefour Sherbrooke, Square McGill, Stanley Towers,
 *     Les Terrasses Embassy, Terrasses de la Montagne.
 *   Hospital pavilions and other institutions, not McGill buildings: Administrative Pavilion (A), Pavillion C,
 *     Pavillion E, Pavillion F, Pavillion R, Pavillon H, Pavillon L, Pavillon S, Institut-Hôpital neurologique
 *     de Montréal, Peoples Church of Montreal, Musée McCord Stewart, Consolato Generale d'Italia,
 *     Institut italien de la culture, Fine Arts Core Education (F.A.C.E.) High School.
 *   Denied by name although a rule below would admit them: Square McGill (private housing; "McGill" in the name),
 *     McTavish Reservoir (city-owned; an area), Parc Jeanne-Mance and Parc Lucia-Kowaluk (city parks).
 *   City or private: Station de pompage McTavish, Maison James-Reid-Wilson, Maison Louis-Joseph-Forget,
 *     Maison Rabinovitch.
 * Doubtful names were dropped rather than guessed; add an id to CAMPUS_EXTRA_IDS if one turns out to be McGill's.
 */
export const CAMPUS_EXTRA_IDS: ReadonlySet<string> = new Set([
  "way/340259593", // Davis House
  "way/340257925", // Charles Meredith House
  "way/165265063", // Thomson House
  "way/46867135", // Hosmer House
  "way/1337794078", // First Peoples' House
  "way/340264155", // Hugessen House
  "way/340262486", // Purvis Hall
  "way/1329927169", // Rexford Hall
  "way/19913932", // Linguistics
  "way/121707723", // Social Studies of Medicine
  "way/46867133", // Royal Victoria College
  "relation/18237980", // University Hall Residence
]);

/** Places the rules below must never admit: private housing and city-owned land that look like campus by name or kind. */
export const CAMPUS_DENY_NAMES: ReadonlySet<string> = new Set([
  // The same stadium as "Percival Molson Stadium": one place, not two.
  "Stade Percival Molson",
  "Square McGill", // private housing; only the /mcgill/i name rule would admit it
  "McTavish Reservoir", // owned by the City of Montréal; only the "area" rule would admit it
  // City parks that came inside the bounds when the north edge was raised for the tennis courts (FEAT-221).
  "Parc Jeanne-Mance",
  "Parc Lucia-Kowaluk",
  // A public high school (FEAT-215 hand-built it as a heritage building), not a McGill place.
  "Fine Arts Core Education (F.A.C.E.) High School",
]);

export function campusPlaces(world: WorldData, heroes: ReadonlySet<string>): Place[] {
  const archetype = new Map<string, string | undefined>();
  for (const building of world.buildings) archetype.set(building.id, building.style?.archetype);
  return buildPlaces(world).filter((place) => {
    const id = place.id;
    if (CAMPUS_DENY_NAMES.has(place.name)) return false;
    if (id !== undefined && heroes.has(id)) return true;
    if (place.kind === "area") return true;
    if (/high school/i.test(place.name)) return false;
    if (id !== undefined && CAMPUS_EXTRA_IDS.has(id)) return true;
    if (id !== undefined && archetype.get(id) === "academic") return true;
    return /mcgill/i.test(place.name);
  });
}
