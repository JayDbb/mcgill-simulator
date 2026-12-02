/** Turns a props file into instanced meshes and the solid posts for collision. Needs no DOM except for signs. */
import * as THREE from "three";
import type { Post } from "../../world/propCollision.ts";
import type { WorldCollision } from "../../world/types.ts";
import type { Season } from "../../ui/hud.ts";
import { dryable } from "./dry.ts";
import { PALETTE } from "../tokens.ts";
import {
  barrierGeometry, benchGeometry, binGeometry, bollardGeometry, coneGeometry, hoopGeometry, lampPostGeometry,
  lanternGeometry, postRingGeometry,
} from "./furniture.ts";
import { CulledInstances, placed, seated, type Placed } from "./instances.ts";
import { TREE_KINDS, type PropRow, type PropsFile } from "./schema.ts";
import { HOOP_SPACING, rowFootprint } from "./shapes.ts";
import { SIGN_POST_OFFSET } from "./signs.ts";
import { treeGeometry, TRUNK_RADIUS } from "./trees.ts";

/** Draw distances in metres from the camera. */
export const CULL = { treeNear: 70, treeFar: 380, lamp: 380, furniture: 150, works: 200 } as const;
/** Different crown shapes per kind, each with its own near mesh. */
const TREE_SHAPES = 2;

export interface PropSets {
  sets: CulledInstances[];
  /** Changes the trees to a season's shapes, and takes the snow off props when `bare`. */
  dress(season: Season, bare: boolean): void;
}

export function propInstances(file: PropsFile, collision: WorldCollision): PropSets {
  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const bareUniform = { value: 0 };
  dryable(lambert, bareUniform);
  /** Each tree set with the shapes it has worn so far, built on first use. */
  const trees: { set: CulledInstances; shape: (season: Season) => THREE.BufferGeometry; worn: Map<Season, THREE.BufferGeometry> }[] = [];
  const glass = new THREE.MeshBasicMaterial({ color: PALETTE.warmLight, vertexColors: true });
  const at = ([x, z, heading]: PropRow, scale = 1): Placed => placed(x, collision.terrainHeight(x, z), z, heading, scale);
  /** Trees get a width and height jitter fixed by position, so a row of one kind is not one repeated shape. */
  const treeAt = (row: PropRow): Placed => {
    const [x, z, heading, , size] = row;
    const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    const g = Math.abs(Math.sin(x * 39.346 + z * 11.135) * 24634.6345) % 1;
    return placed(x, collision.terrainHeight(x, z), z, heading, size * (0.93 + g * 0.14), size * (0.88 + h * 0.37));
  };
  const onSlope = ([x, z, heading]: PropRow, halfX: number, halfZ: number): Placed =>
    seated((px, pz) => collision.terrainHeight(px, pz), x, z, heading, halfX, halfZ);
  const sets: CulledInstances[] = [];
  const add = (name: string, geometry: () => THREE.BufferGeometry, items: Placed[], far: number, near = 0, material: THREE.Material = lambert): void => {
    if (items.length) sets.push(new CulledInstances(`props-${name}`, geometry(), material, items, near, far));
  };

  TREE_KINDS.forEach((kind, k) => {
    const rows = file.props.tree.filter((row) => row[3] === k);
    const addTree = (
      name: string, seed: number, detail: "near" | "far", items: Placed[], far: number, near = 0,
    ): void => {
      if (!items.length) return;
      const shape = (season: Season): THREE.BufferGeometry => treeGeometry(kind, seed, detail, season);
      const winter = shape("winter");
      add(name, () => winter, items, far, near);
      trees.push({ set: sets.at(-1)!, shape, worn: new Map([["winter", winter]]) });
    };
    for (let shape = 0; shape < TREE_SHAPES; shape++) {
      const mine = rows.filter((row) => shapeOf(row) === shape).map(treeAt);
      addTree(`${kind}-${shape}`, 101 * (k + 1) + shape, "near", mine, CULL.treeNear);
    }
    addTree(`${kind}-far`, 101 * (k + 1), "far", rows.map(treeAt), CULL.treeFar, CULL.treeNear);
  });

  const lamps = file.props.lamp.map((row) => at(row));
  add("lamp-posts", lampPostGeometry, lamps, CULL.lamp);
  add("lanterns", lanternGeometry, lamps, CULL.lamp, 0, glass);
  add("benches", () => benchGeometry(true), file.props.bench.filter((r) => r[3] === 0).map((r) => onSlope(r, 0.72, 0.17)), CULL.furniture);
  add("backless-benches", () => benchGeometry(false), file.props.bench.filter((r) => r[3] === 1).map((r) => onSlope(r, 0.72, 0.17)), CULL.furniture);
  add("bins", binGeometry, file.props.bin.map((r) => at(r)), CULL.furniture);
  add("post-rings", postRingGeometry, file.props.rack.filter((r) => r[3] === 0).map((r) => at(r)), CULL.furniture);
  const hoops = file.props.rack.filter((r) => r[3] === 1).flatMap(([x, z, heading, , count]) =>
    Array.from({ length: count }, (_, i) => {
      // Along the rack's local x axis, which is (cos h, sin h) in the world.
      const offset = (i - (count - 1) / 2) * HOOP_SPACING;
      const [hx, hz] = [x + Math.cos(heading) * offset, z + Math.sin(heading) * offset];
      return seated((px, pz) => collision.terrainHeight(px, pz), hx, hz, heading, 0.2, 0.35);
    }));
  add("hoops", hoopGeometry, hoops, CULL.furniture);
  add("bollards", bollardGeometry, file.props.bollard.map((r) => at(r)), CULL.furniture);
  add("cones", coneGeometry, file.props.cone.map((r) => at(r)), CULL.works);
  add("barriers", barrierGeometry, file.props.barrier.map((r) => onSlope(r, 0.78, 0.28)), CULL.works);
  return {
    sets,
    dress(season, bare) {
      bareUniform.value = bare ? 1 : 0;
      for (const { set, shape, worn } of trees) {
        let geometry = worn.get(season);
        if (!geometry) worn.set(season, (geometry = shape(season)));
        set.setGeometry(geometry);
      }
    },
  };
}

/** Which crown shape a tree uses: fixed by its position. */
const shapeOf = ([x, z]: PropRow): number => Math.abs(Math.round(x * 7 + z * 13)) % TREE_SHAPES;

/** Top of furniture collision above the highest ground under it: more than a jump clears. */
const FURNITURE_HEIGHT = 1.2;

/** Everything that blocks movement: trunks, posts and furniture. Cones do not. */
export function solidPosts(file: PropsFile, collision: WorldCollision): Post[] {
  const post = (x: number, z: number, radius: number, height: number): Post => {
    const ground = collision.terrainHeight(x, z);
    return { x, z, radius, base: ground - 1, top: ground + height };
  };
  const furniture = (["bench", "bin", "rack", "barrier"] as const).flatMap((type) =>
    file.props[type].map((row): Post => {
      const shape = rowFootprint(type, row);
      const ends = [collision.terrainHeight(shape.x, shape.z), collision.terrainHeight(shape.x2, shape.z2)];
      return { ...shape, base: Math.min(...ends) - 1, top: Math.max(...ends) + FURNITURE_HEIGHT };
    }));
  return [
    ...furniture,
    ...file.props.tree.map(([x, z, , kind, size]) => post(x, z, TRUNK_RADIUS[TREE_KINDS[kind]!] * size, 3)),
    ...file.props.lamp.map(([x, z]) => post(x, z, 0.16, 4.5)),
    ...file.props.bollard.map(([x, z]) => post(x, z, 0.12, 1.2)),
    ...file.signs.flatMap(({ x, z, heading }) => [-1, 1].map((side) =>
      post(x + Math.cos(heading) * SIGN_POST_OFFSET * side, z + Math.sin(heading) * SIGN_POST_OFFSET * side, 0.08, 2.5))),
  ];
}
