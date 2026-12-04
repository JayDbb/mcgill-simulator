/**
 * REVIEW_POSES hygiene: a camera inside a building's prism sees cornices and roofs float in the sky (back faces are
 * culled), and a pose whose target is on the wrong building misleads every blind review. Eyes are checked against the
 * mapped prisms (buildings the landmarks do not replace) and every landmark solid; targets against the building each
 * pose is meant to show, named by its way id.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { pointInRings } from "../src/core/geometry2d.ts";
import { buildLandmarks, type BuiltLandmarks } from "../src/render/landmarks/build.ts";
import { REVIEW_POSES } from "../src/render/poses.ts";
import { buildingExtent } from "../src/world/collision.ts";
import { sampleTerrain } from "../src/world/terrain.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";

/** The building (way id) each pose is meant to show. `null`: the target is a statue, wall, stair, field or street, not a building. */
const SUBJECT: Record<string, string | null> = {
  flag: "way/21340756", flag2: "way/21340756", a: "way/21340756", b: "way/21340756", // Arts
  c: "way/143798969", d: "way/143798969", // Roddick Gates
  e: "way/20168831", // Redpath Museum
  f: "way/19912994", // Leacock
  g: "way/19912993", // McLennan Library
  h: "way/20168923", // Redpath Library
  i: "way/20168777", // Burnside Hall
  j: "way/20168781", // Schulich Library
  k: "way/20168784", // Macdonald Engineering
  l: "way/21340759", // James Administration
  m: "way/20168954", // Morrice Hall
  n: "way/21341172", // Strathcona Anatomy and Dentistry
  o: "way/1434436103", s: "way/1434436103", // McIntyre Medical
  w: "way/80263147", // Strathcona Music
  x: "way/21340760", // Wong
  y: "way/112977926", // McConnell Engineering
  aa: "way/23815120", // Duff Medical
  ab: "way/21341557", // Trottier
  ac: "way/20168778", // Otto Maass
  ad: "way/20168782", // Macdonald-Harrington
  ae: "way/21341787", // Birks
  af: "way/30176563", // Brown Student Services
  ag: "way/80263149", // Elizabeth Wirth (New Music Building)
  bi: "relation/19015291", // 1140 Pine
  bj: "way/30176550", // Trottier Space Institute (the pose is labelled Trottier Space / Maison Adams)
  bk: "way/340072817", // La Citadelle
  bl: null, // Rue McTavish looking downtown (street; no single building footprint)
  bx: "way/20169169", // Bronfman, Rue McTavish front
  bm: "way/20168923", // Redpath Library terrace beside the Hall, looking toward McLennan
  bs: "way/20168923", // Redpath Library terrace, back toward McLennan
  bn: "way/19912993", // McLennan Service Point corner
  bo: "way/19912993", // McLennan Service Point entrance from the McTavish passage
  bp: "way/20168923", // Modern Redpath Library wing from the terrace
  br: "way/30176570", // Armstrong Building
  bu: "way/30176564", // University Centre (SSMU)
  aj: "way/112976640", // Adams
  al: "way/20169169", // Bronfman
  am: "way/340262486", // Purvis Hall
  an: "way/21341788", // Wilson Hall
  ao: "way/340258402", // Chancellor Day Hall
  ap: "way/46867135", // Hosmer House
  aq: "way/165265063", // Thomson House
  ar: "way/21342091", // Faculty Club
  as: "way/20168780", // Pulp and Paper
  at: "way/340257925", // Charles Meredith House
  au: "way/340259593", // Davis House
  av: "way/340263720", // Duggan House
  aw: "way/343725332", // Rabinovitch House
  ax: "way/340259952", // Alice Graham House
  ay: "way/340257818", // Lady Meredith House
  az: "way/121707723", // J.K.L. Ross House
  ba: "way/30176590", // McConnell Arena
  bb: "way/340264125", // Angus-McIntyre Houses
  bc: "way/372921057", // Sherbrooke 680
  bd: "way/340253780", // Maison James-Reid-Wilson
  be: "way/340253897", // Maison Louis-Joseph-Forget
  bf: "way/343727135", // Beatty Hall
  bg: "way/340257871", // Meredith Stables
  bh: "way/80253182", // F.A.C.E. school
  ne1: null, ne2: null, // cut-out figures sculpture and the hot-dog stand (props, not buildings)
  p: null, q: null, r: null, t: null, u: null, v: null, z: null, ah: null, ai: null, ak: null,
};

/** Metres from the target to the subject's footprint (the aim point may sit on a wall or a step in front of it). */
const TARGET_REACH = 4;
/** Poses that aim through a gate or a gap onto their subject, not at its wall. */
const REACH_OVERRIDE: Record<string, number> = { c: 10 };
/** The eye must clear every prism by this much (a camera against a wall shows only the wall). */
const EYE_CLEARANCE = 1;
/** The near plane and a little more: an eye this close to a lid or a floor is inside. */
const VERTICAL_SLACK = 0.3;

function ringDistance(x: number, z: number, rings: readonly Float32Array[]): number {
  if (pointInRings(x, z, rings)) return 0;
  let best = Infinity;
  for (const ring of rings) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = ring[i * 2]!;
      const az = ring[i * 2 + 1]!;
      const dx = ring[j * 2]! - ax;
      const dz = ring[j * 2 + 1]! - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
  }
  return best;
}

let world: WorldData;
let built: BuiltLandmarks;
beforeAll(async () => {
  world = await loadRealWorld();
  built = buildLandmarks(world);
}, 120_000);

describe("review poses", () => {
  it("names a subject for every pose", () => {
    expect(Object.keys(REVIEW_POSES).filter((name) => !(name in SUBJECT))).toEqual([]);
    expect(Object.keys(SUBJECT).filter((name) => !(name in REVIEW_POSES))).toEqual([]);
  });

  it("keeps every eye outside every building and landmark prism", () => {
    const inside: string[] = [];
    for (const [name, pose] of Object.entries(REVIEW_POSES)) {
      const { x, z, height } = pose.eye;
      const eyeY = sampleTerrain(world.terrain, x, z) + height;
      for (const building of world.buildings) {
        if (!building.solid || built.replaced.has(building.id)) continue;
        const { base, top } = buildingExtent(world, building);
        if (eyeY < base - VERTICAL_SLACK || eyeY > top + VERTICAL_SLACK) continue;
        if (ringDistance(x, z, building.rings) < EYE_CLEARANCE) inside.push(`${name}: ${building.id} ${building.name ?? ""}`);
      }
      for (const solid of built.solids) {
        if (solid.floor || solid.barrier) continue;
        if (eyeY < solid.base - VERTICAL_SLACK || eyeY > solid.top + VERTICAL_SLACK) continue;
        if (ringDistance(x, z, solid.rings) < EYE_CLEARANCE) inside.push(`${name}: landmark solid ${solid.base.toFixed(1)}..${solid.top.toFixed(1)}`);
      }
    }
    expect(inside).toEqual([]);
  });

  it("aims every pose at its building", () => {
    const off: string[] = [];
    for (const [name, pose] of Object.entries(REVIEW_POSES)) {
      const id = SUBJECT[name];
      if (!id) continue;
      const building = world.buildings.find((b) => b.id === id);
      if (!building) {
        off.push(`${name}: ${id} is not in the pack`);
        continue;
      }
      const d = ringDistance(pose.target.x, pose.target.z, building.rings);
      if (d > (REACH_OVERRIDE[name] ?? TARGET_REACH)) off.push(`${name}: target is ${d.toFixed(1)} m from ${id} ${building.name ?? ""}`);
    }
    expect(off).toEqual([]);
  });
});
