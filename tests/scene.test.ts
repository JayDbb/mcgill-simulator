/** The rendered 3D prisms must cover exactly what collision treats as solid. */
import { describe, expect, it } from "vitest";
import { closestOnSegment, groupRings, pointInRings } from "../src/core/geometry2d.ts";
import { buildingGeometry } from "../src/world/scene.ts";
import type { Building } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";

/** Upward-facing triangles of the prism, projected to [x, z] pairs. */
function roofTriangles(positions: ArrayLike<number>): number[][] {
  let top = -Infinity;
  for (let i = 1; i < positions.length; i += 3) top = Math.max(top, positions[i]!);
  const roof: number[][] = [];
  for (let i = 0; i < positions.length; i += 9) {
    if ([1, 4, 7].every((o) => Math.abs(positions[i + o]! - top) < 1e-3)) {
      roof.push([0, 2, 3, 5, 6, 8].map((o) => positions[i + o]!));
    }
  }
  return roof;
}

function nearEdge(x: number, z: number, building: Building): boolean {
  return building.rings.some((ring) => {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const c = closestOnSegment(x, z, ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!);
      if (Math.hypot(x - c.x, z - c.z) < 0.1) return true;
    }
    return false;
  });
}

describe("ring grouping", () => {
  const outer = [0, 0, 10, 0, 10, 10, 0, 10];

  it("treats an inner ring as a hole even when its first vertex is on the outline", () => {
    const courtyard = [0, 5, 4, 3, 4, 7];
    expect(groupRings([outer, courtyard])).toEqual([{ outer, holes: [courtyard] }]);
  });

  it("treats an adjacent part sharing a wall as a second outer ring", () => {
    const annex = [10, 2, 10, 8, 15, 8, 15, 2];
    expect(groupRings([outer, annex]).map((g) => g.holes.length)).toEqual([0, 0]);
  });
});

describe("rendered buildings match collision", () => {
  it("has roof exactly where each real footprint is solid", async () => {
    const world = await loadRealWorld();
    const mismatched: string[] = [];
    let checked = 0;
    for (const building of world.buildings.filter((b) => b.solid)) {
      const geometry = buildingGeometry(world, building);
      const roof = roofTriangles(geometry.getAttribute("position").array);
      geometry.dispose();
      const xs = building.rings.flatMap((r) => Array.from(r).filter((_, i) => i % 2 === 0));
      const zs = building.rings.flatMap((r) => Array.from(r).filter((_, i) => i % 2 === 1));
      const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      const step = Math.max(0.8, Math.max(maxX - minX, maxZ - minZ) / 60);
      let wrong = 0;
      for (let x = minX + step / 3; x < maxX; x += step) {
        for (let z = minZ + step / 3; z < maxZ; z += step) {
          if (nearEdge(x, z, building)) continue;
          const drawn = roof.some((t) => pointInRings(x, z, [t]));
          if (drawn !== pointInRings(x, z, building.rings)) wrong++;
          checked++;
        }
      }
      if (wrong) mismatched.push(`${building.id}: ${wrong} samples`);
    }
    expect(checked).toBeGreaterThan(10_000);
    expect(mismatched).toEqual([]);
  }, 60_000);

  // A wall facing the wrong way is culled, so it is invisible from where the player stands.
  it("faces every wall out of the solid, including courtyard walls", async () => {
    const world = await loadRealWorld();
    const wrong = new Map<string, number>();
    let walls = 0;
    for (const building of world.buildings.filter((b) => b.solid)) {
      const geometry = buildingGeometry(world, building);
      const positions = geometry.getAttribute("position").array;
      const normals = geometry.getAttribute("normal").array;
      for (let i = 0; i < positions.length; i += 9) {
        if (Math.abs(normals[i + 1]!) > 0.5) continue;
        const x = (positions[i]! + positions[i + 3]! + positions[i + 6]!) / 3;
        const z = (positions[i + 2]! + positions[i + 5]! + positions[i + 8]!) / 3;
        const front = pointInRings(x + normals[i]! * 0.05, z + normals[i + 2]! * 0.05, building.rings);
        const behind = pointInRings(x - normals[i]! * 0.05, z - normals[i + 2]! * 0.05, building.rings);
        // Shared walls between adjacent parts have solid or air on both sides.
        if (front === behind) continue;
        walls++;
        if (front) wrong.set(building.id, (wrong.get(building.id) ?? 0) + 1);
      }
      geometry.dispose();
    }
    expect(walls).toBeGreaterThan(5_000);
    expect(Object.fromEntries(wrong)).toEqual({});
  }, 60_000);
});
