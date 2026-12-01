/**
 * OSM tags to facade archetype and roof facts (DATA-101.3). Data only: how a building
 * looks, including any seeded or hand-picked styling, belongs to the renderer.
 */
import {
  TAGGED_ROOF_SHAPES, TAGGED_ROOFS, TAGGED_WALLS, type Archetype, type BuildingStyle,
} from "../../src/world/types.ts";

const BY_VALUE: Record<Exclude<Archetype, "unclassified">, string[]> = {
  academic: ["university", "college", "school", "library"],
  residential: ["apartments", "house", "detached", "semidetached_house", "terrace", "residential", "dormitory", "student_accommodation"],
  commercial: ["retail", "office", "commercial", "hotel"],
  civic: ["hospital", "government", "church", "chapel", "synagogue", "place_of_worship"],
  utility: ["parking", "garage", "shed", "outbuilding", "service", "pumping_station", "construction"],
};
const ARCHETYPE_OF = new Map(Object.entries(BY_VALUE).flatMap(([archetype, values]) => values.map((v) => [v, archetype as Archetype])));

/** A specific `building` value wins; `amenity` is read when it says nothing we know. */
export function archetypeOf(tags: Record<string, string>): Archetype {
  return ARCHETYPE_OF.get(tags.building ?? "") ?? ARCHETYPE_OF.get(tags.amenity ?? "") ?? "unclassified";
}

const known = <T extends string>(values: readonly T[], value: string | undefined): T | undefined => {
  if (value === undefined) return undefined;
  return values.find((v) => v === value) ?? ("other" as T);
};

const WALL_SYNONYMS: Record<string, string> = { limestone: "stone", sandstone: "stone" };

export function styleOf(tags: Record<string, string>): BuildingStyle {
  const wall = tags["building:material"] ?? tags.material;
  const roofShape = known(TAGGED_ROOF_SHAPES, tags["roof:shape"]);
  const wallClass = known(TAGGED_WALLS, wall === undefined ? undefined : (WALL_SYNONYMS[wall] ?? wall));
  const roofMaterial = known(TAGGED_ROOFS, tags["roof:material"]);
  const year = /^(1[6-9]\d\d|20\d\d)(-|$)/.exec(tags.start_date ?? "");
  return {
    archetype: archetypeOf(tags),
    ...(roofShape ? { roofShape } : {}),
    ...(wallClass ? { wall: wallClass } : {}),
    ...(roofMaterial ? { roofMaterial } : {}),
    ...(year ? { startYear: Number(year[1]) } : {}),
  };
}
