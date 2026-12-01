import { describe, expect, it } from "vitest";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";
import { buildPlaces, filterPlaces, foldText } from "../src/ui/wayfinding/places.ts";
import {
  ARRIVE_METRES, arrived, bearingTo, distanceToPlace, formatDistance, relativeBearing,
} from "../src/ui/wayfinding/navigation.ts";

const named = (name: string, ...rect: [number, number, number, number]) => ({ ...box(name, ...rect), name });

describe("foldText", () => {
  it("ignores accents, case and ligatures", () => {
    expect(foldText("École de Musique")).toBe("ecole de musique");
    expect(foldText("  Bibliothèque  Redpath ")).toBe("bibliotheque redpath");
    expect(foldText("Œuvre")).toBe("oeuvre");
  });
});

describe("filterPlaces", () => {
  const world = flatWorld([
    named("Bibliothèque Redpath", 0, 0, 10, 10),
    named("Redpath Hall", 20, 0, 30, 10),
    named("Macdonald Engineering Building", 40, 0, 50, 10),
    box("unnamed", 60, 0, 70, 10),
  ]);
  const places = buildPlaces(world);

  it("lists only named features, one per name", () => {
    expect(places.map((p) => p.name).sort()).toEqual(
      ["Bibliothèque Redpath", "Macdonald Engineering Building", "Redpath Hall"],
    );
  });
  it("matches without accents in either direction", () => {
    expect(filterPlaces(places, "bibliotheque").map((p) => p.name)).toEqual(["Bibliothèque Redpath"]);
    expect(filterPlaces(places, "BIBLIOTHÈQUE").map((p) => p.name)).toEqual(["Bibliothèque Redpath"]);
  });
  it("requires every word, in any order", () => {
    expect(filterPlaces(places, "hall red").map((p) => p.name)).toEqual(["Redpath Hall"]);
    expect(filterPlaces(places, "red zzz")).toEqual([]);
  });
  it("ranks prefix matches before inner matches and respects the limit", () => {
    expect(filterPlaces(places, "red").map((p) => p.name)).toEqual(["Redpath Hall", "Bibliothèque Redpath"]);
    expect(filterPlaces(places, "e", 2)).toHaveLength(2);
  });
  it("returns nothing for an empty query", () => {
    expect(filterPlaces(places, "   ")).toEqual([]);
  });
  it("uses a point inside a rectangular footprint as the target", () => {
    const hall = places.find((p) => p.name === "Redpath Hall")!;
    expect(hall.x).toBeCloseTo(25);
    expect(hall.z).toBeCloseTo(5);
  });
});

describe("real pack", () => {
  it("offers only names that exist in the data", async () => {
    const world = await loadRealWorld();
    const places = buildPlaces(world);
    expect(places.length).toBeGreaterThan(20);
    const names = new Set<string | undefined>(world.buildings.map((b) => b.name?.trim()));
    for (const area of world.areas) names.add(area.name?.trim());
    for (const place of places) expect(names.has(place.name)).toBe(true);
  });
});

describe("bearing and distance", () => {
  it("uses the game's heading: 0 is north (-z), clockwise positive", () => {
    expect(bearingTo(0, 0, 0, -10)).toBeCloseTo(0);
    expect(bearingTo(0, 0, 10, 0)).toBeCloseTo(Math.PI / 2);
    expect(bearingTo(0, 0, 0, 10)).toBeCloseTo(Math.PI);
    expect(bearingTo(0, 0, -10, 0)).toBeCloseTo(-Math.PI / 2);
  });
  it("relative bearing wraps to (-pi, pi]", () => {
    expect(relativeBearing(Math.PI / 2, 0)).toBeCloseTo(Math.PI / 2);
    expect(relativeBearing(0, Math.PI / 2)).toBeCloseTo(-Math.PI / 2);
    expect(relativeBearing(-3, 3)).toBeCloseTo(2 * Math.PI - 6);
    expect(relativeBearing(0.1, 0.1)).toBeCloseTo(0);
  });
  it("measures distance to the footprint, zero inside it", () => {
    const place = buildPlaces(flatWorld([named("A", 0, 0, 10, 10)]))[0]!;
    expect(distanceToPlace(place, 5, 5)).toBe(0);
    expect(distanceToPlace(place, 30, 5)).toBeCloseTo(20);
    expect(distanceToPlace(place, 13, 14)).toBeCloseTo(5);
  });
  it("formats whole metres and kilometres", () => {
    expect(formatDistance(0)).toBe("0 m");
    expect(formatDistance(42.4)).toBe("42 m");
    expect(formatDistance(999.6)).toBe("1.0 km");
    expect(formatDistance(1460)).toBe("1.5 km");
  });
});

describe("arrival", () => {
  const place = buildPlaces(flatWorld([named("A", 0, 0, 10, 10)]))[0]!;
  it("arrives inside the footprint or within the arrival radius of it", () => {
    expect(arrived(place, 5, 5)).toBe(true);
    expect(arrived(place, 10 + ARRIVE_METRES - 0.5, 5)).toBe(true);
    expect(arrived(place, 10 + ARRIVE_METRES + 0.5, 5)).toBe(false);
  });
});
