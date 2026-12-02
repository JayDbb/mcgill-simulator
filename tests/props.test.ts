/** ART-107: the committed props, tested against the real world pack. */
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { closestOnSegment, pointInRings } from "../src/core/geometry2d.ts";
import { PROP_TYPES, PROPS_SCHEMA, type PropRow, type PropsFile, type PropType } from "../src/render/props/schema.ts";
import { arrowStep } from "../src/render/props/signs.ts";
import { propInstances } from "../src/render/props/scene.ts";
import { rowFootprint } from "../src/render/props/shapes.ts";
import { ribbonsOf, type Ribbon } from "../src/render/layers/ground/ways.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import { PLAY_SPAWN } from "../src/ui/spawn.ts";
import type { Way, WorldData } from "../src/world/types.ts";
import { PROPS_PATHS } from "../tools/pipeline/props/paths.ts";
import { createSite } from "../tools/pipeline/props/rules.ts";
import { inSightWindow, SIGHT_DEPTH, sightWindows, type FaceOverride } from "../tools/pipeline/props/sight.ts";
import { inVistaCorridor } from "../tools/pipeline/props/vista.ts";
import { loadRealWorld } from "./helpers.ts";

const file = JSON.parse(readFileSync(PROPS_PATHS.output, "utf8")) as PropsFile;
const hand: [PropType, PropRow][] = PROP_TYPES.flatMap((type) =>
  file.props[type].filter((row) => row[5] === 1).map((row): [PropType, PropRow] => [type, row]));
let world: WorldData;

beforeAll(async () => {
  world = await loadRealWorld();
});

const inBuilding = (x: number, z: number): boolean => world.buildings.some((b) => b.solid && pointInRings(x, z, b.rings));

function distanceTo(x: number, z: number, wanted: (way: Way) => boolean): number {
  let best = Infinity;
  for (const way of world.ways.filter(wanted)) {
    const p = way.points;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const c = closestOnSegment(x, z, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!);
      best = Math.min(best, Math.hypot(x - c.x, z - c.z));
    }
  }
  return best;
}

const ribbons = (): Ribbon[] => ribbonsOf(world);

/** Gap to the nearest edge of the ribbons the ground layer draws; negative is on one. */
function edgeGap(x: number, z: number, wanted: (ribbon: Ribbon) => boolean): number {
  let best = Infinity;
  for (const ribbon of ribbons().filter(wanted)) {
    const p = ribbon.points;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const c = closestOnSegment(x, z, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!);
      best = Math.min(best, Math.hypot(x - c.x, z - c.z) - ribbon.halfWidth);
    }
  }
  return best;
}

describe("ART-107 props data", () => {
  it("has the expected schema, ODbL provenance and a placement notice", () => {
    expect(file.schema).toBe(PROPS_SCHEMA);
    expect(file.sources[0]!.license).toContain("Open Database License");
    expect(file.placementNotice).toMatch(/not survey data/);
    expect(file.props.tree.length).toBeGreaterThan(1000);
    expect(file.props.lamp.length).toBeGreaterThan(90);
  });

  it("puts no hand-placed prop or sign inside a building, on a road or on a path", () => {
    expect(hand.length).toBeGreaterThan(20);
    const spots = [...hand.map(([type, [x, z]]) => ({ type, x, z })), ...file.signs.map(({ x, z }) => ({ type: "sign", x, z }))];
    for (const { type, x, z } of spots) {
      const where = `${type} at ${x}, ${z}`;
      expect(inBuilding(x, z), where).toBe(false);
      // Clear of the edges the ground layer draws.
      expect(edgeGap(x, z, (r) => r.role === "road"), where).toBeGreaterThanOrEqual(0.39);
      expect(edgeGap(x, z, (r) => r.role !== "road"), where).toBeGreaterThanOrEqual(0.39);
    }
  });

  it("keeps cones and barriers well away from walking lines", () => {
    for (const [, [x, z]] of hand.filter(([type]) => type === "cone" || type === "barrier")) {
      expect(distanceTo(x, z, (w) => w.kind !== "road")).toBeGreaterThanOrEqual(3);
    }
  });

  it("puts no prop on a drawn road, path or stair, except bollards, which belong on ways", () => {
    const inside: string[] = [];
    for (const type of PROP_TYPES.filter((t) => t !== "bollard")) {
      for (const row of file.props[type]) {
        const shape = rowFootprint(type, row);
        for (let i = 0; i <= 20; i++) {
          const x = shape.x + ((shape.x2 - shape.x) * i) / 20;
          const z = shape.z + ((shape.z2 - shape.z) * i) / 20;
          // Rows are rounded to centimetres.
          if (edgeGap(x, z, () => true) < shape.radius - 0.02) {
            inside.push(`${type} at ${row[0]}, ${row[1]}`);
            break;
          }
        }
      }
    }
    expect(inside).toEqual([]);
  }, 120_000);

  it("seats benches, barriers and bike hoops on sloping ground", () => {
    const collision = new FootprintCollision(world);
    const { sets } = propInstances(file, collision);
    const feet: Record<string, [number, number][]> = {
      "props-benches": [[-0.72, -0.17], [0.72, -0.17], [-0.72, 0.17], [0.72, 0.17]],
      "props-backless-benches": [[-0.72, -0.17], [0.72, -0.17], [-0.72, 0.17], [0.72, 0.17]],
      "props-barriers": [[-0.78, -0.28], [0.78, -0.28], [-0.78, 0.28], [0.78, 0.28]],
      "props-hoops": [[0, -0.35], [0, 0.35]],
    };
    const matrix = new THREE.Matrix4();
    const point = new THREE.Vector3();
    let checked = 0;
    let worst = 0;
    for (const set of sets) {
      const local = feet[set.mesh.name];
      if (!local) continue;
      for (const row of [...file.props.bench, ...file.props.barrier, ...file.props.rack]) {
        set.cull(row[0], row[1]);
        for (let i = 0; i < set.mesh.count; i++) {
          set.mesh.getMatrixAt(i, matrix);
          for (const [x, z] of local) {
            point.set(x, 0, z).applyMatrix4(matrix);
            worst = Math.max(worst, Math.abs(point.y - collision.terrainHeight(point.x, point.z)));
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(500);
    expect(worst).toBeLessThanOrEqual(0.15);
  }, 120_000);

  it("puts no prop inside a building", () => {
    for (const type of PROP_TYPES) {
      for (const [x, z] of file.props[type]) expect(inBuilding(x, z), `${type} at ${x}, ${z}`).toBe(false);
    }
  });

  it("leaves the Lower Field to Arts view free of trees, and nothing on the spawn point", () => {
    expect(file.props.tree.filter(([x, z]) => inVistaCorridor(x, z))).toEqual([]);
    for (const type of PROP_TYPES) {
      for (const [x, z] of file.props[type]) expect(Math.hypot(x - PLAY_SPAWN.x, z - PLAY_SPAWN.z)).toBeGreaterThan(1);
    }
  });

  it("keeps trees and lamps out of the sight window in front of each landmark's main face", () => {
    const placement = JSON.parse(readFileSync(PROPS_PATHS.placement, "utf8")) as { sightFaces: FaceOverride[] };
    const windows = sightWindows(world, createSite(world.buildings, world.ways), placement.sightFaces);
    // Doors named by hand from the landmarks' own constants are always there, and each reaches its own depth.
    expect(windows.map((w) => w.name)).toEqual(expect.arrayContaining([
      "strathcona", "mccall-macbain-house", "birks", "brown", "wilson-hall", "university-centre", "purvis", "lady-meredith-house",
    ]));
    const deep = windows.filter((w) => ["university-centre", "purvis", "lady-meredith-house"].includes(w.name) && w.depth > SIGHT_DEPTH);
    expect(deep.map((w) => w.depth)).toEqual([14, 14, 14]);
    expect(windows.length).toBeGreaterThan(50);
    for (const type of ["tree", "lamp"] as const) {
      for (const [x, z] of file.props[type]) expect(inSightWindow(windows, x, z), `${type} at ${x}, ${z}`).toBe(false);
    }
  });

  it("takes sign text only from OSM names, French first", () => {
    const osm = JSON.parse(gunzipSync(readFileSync("data/raw/osm-campus.json.gz")).toString("utf8")) as {
      elements: { type: string; id: number; tags?: Record<string, string> }[];
    };
    expect(file.signs.length).toBeGreaterThan(0);
    for (const entry of file.signs.flatMap((sign) => sign.entries)) {
      const tags = osm.elements.find((e) => `${e.type}/${e.id}` === entry.id)!.tags!;
      expect(entry.fr).toBe(tags["name:fr"] ?? tags.name);
      if (entry.en !== null) expect([tags["name:en"], tags.name]).toContain(entry.en);
    }
  });

  it("points sign arrows relative to the reader of each face", () => {
    const sign = { x: 0, z: 0 };
    // The front faces south, so its reader looks north.
    const south = Math.PI;
    expect(arrowStep(sign, south, { x: 0, z: -10 })).toBe(0);
    expect(arrowStep(sign, south, { x: 10, z: 0 })).toBe(2);
    expect(arrowStep(sign, south, { x: -10, z: 0 })).toBe(6);
    expect(arrowStep(sign, 0, { x: 10, z: 0 })).toBe(6);
  });
});
