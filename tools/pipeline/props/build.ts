/** Pure, offline build of public/data/props.json from the versioned extracts and the placement file. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { campusBounds, toLocal } from "../../../src/core/coords.ts";
import {
  PROP_TYPES, PROPS_SCHEMA, TREE_KINDS,
  type PropRow, type PropsFile, type PropSource, type PropType, type Sign, type SignEntry,
} from "../../../src/render/props/schema.ts";
import { normalize, type OsmElement, type Overrides } from "../normalize.ts";
import { PATHS } from "../paths.ts";
import { PROPS_PATHS } from "./paths.ts";
import { createSite, HAND, HAND_WORKS, ROAD_HALF_WIDTH, type Clearance, type Site } from "./rules.ts";
import { inVistaCorridor } from "./vista.ts";

interface PointElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  geometry?: { lat: number; lon: number }[];
  tags: Record<string, string>;
}

export interface Placement {
  notice: string;
  /** Props at fixed spacing beside a mapped way. side: 1 right of the way's direction, -1 left. */
  runs: { type: PropType; way: string; spacing: number; offset: number; side: 1 | -1; reason: string }[];
  points: { type: PropType; x: number; z: number; heading?: number; variant?: string; reason: string }[];
  signs: { x: number; z: number; heading: number; to: string[]; reason: string }[];
}

export interface PropsReport {
  fetched: Record<string, number>;
  kept: Record<PropType, { osm: number; hand: number }>;
  dropped: Record<string, number>;
  moved: Record<string, number>;
  treeKinds: { fromLeafType: number; invented: number };
}

/** A run skips a spot closer than this to a prop of the same type. */
const RUN_SPACING_MIN: Partial<Record<PropType, number>> = { lamp: 13, bin: 15, bench: 4, tree: 5 };
const TREE_ROW_SPACING = 8;

const sha = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const readOsm = <T>(bytes: Buffer): T[] => (JSON.parse(gunzipSync(bytes).toString("utf8")) as { elements: T[] }).elements;
const round = (v: number, places = 2): number => Math.round(v * 10 ** places) / 10 ** places;

/** FNV-1a, so that variants are stable across machines and refetches. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

/** Heading from a point toward another, 0 north, positive toward east. */
const headingTo = (x: number, z: number, tx: number, tz: number): number => round(Math.atan2(tx - x, -(tz - z)), 3);

const typeOf = (tags: Record<string, string>): PropType | "tree_row" | null => {
  if (tags.natural === "tree") return "tree";
  if (tags.natural === "tree_row") return "tree_row";
  if (tags.highway === "street_lamp") return "lamp";
  if (tags.amenity === "bench") return "bench";
  if (tags.amenity === "waste_basket") return "bin";
  if (tags.amenity === "bicycle_parking") return "rack";
  if (tags.barrier === "bollard") return "bollard";
  return null;
};

function treeVariant(tags: Record<string, string>, seed: number): { kind: number; tagged: boolean } {
  if (tags.leaf_type === "needleleaved") return { kind: TREE_KINDS.indexOf("spruce"), tagged: true };
  // Species are not mapped here. Broadleaved trees become maple or elm by hash; untagged
  // trees get an occasional spruce for winter colour. Both choices are invented.
  const roll = seed % 100;
  if (tags.leaf_type === "broadleaved") return { kind: roll < 62 ? 0 : 1, tagged: false };
  return { kind: roll < 55 ? 0 : roll < 90 ? 1 : 2, tagged: false };
}

/** Real mapped furniture may sit close to a way, but not in the middle of one or inside a building. */
function osmRejection(site: Site, type: PropType, x: number, z: number): string | null {
  if (site.insideBuilding(x, z)) return "inside a building footprint";
  // Bollards belong on ways.
  if (type === "bollard") return null;
  if (site.nearest(x, z, "road").distance < ROAD_HALF_WIDTH - 1) return "in the middle of a road";
  return null;
}

/** A trunk or post this close to a path centreline is moved aside, so it does not stand in the walking line. */
const ON_PATH = 0.7;
const ASIDE = 1.1;

/** The spot beside the path, on whichever side is free; null when neither side is. */
function besidePath(site: Site, x: number, z: number): { x: number; z: number } | null {
  const near = site.nearest(x, z, "path");
  // A node exactly on the line has no side of its own: take the direction of the line from a nearby sample.
  let [dx, dz] = [x - near.x, z - near.z];
  if (Math.hypot(dx, dz) < 0.05) {
    const along = site.nearest(x + 0.3, z + 0.3, "path");
    [dx, dz] = [-(along.z - near.z), along.x - near.x];
  }
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return null;
  for (const side of [1, -1]) {
    const spot = { x: near.x + (dx / length) * ASIDE * side, z: near.z + (dz / length) * ASIDE * side };
    if (!osmRejection(site, "tree", spot.x, spot.z) && site.nearest(spot.x, spot.z, "path").distance >= ON_PATH) return spot;
  }
  return null;
}

export function buildProps() {
  const rawBytes = readFileSync(PROPS_PATHS.raw);
  const info = readJson<{ retrievedAt: string; osmTimestamp: string }>(PROPS_PATHS.rawInfo);
  const elements = readOsm<PointElement>(rawBytes);
  const campusBytes = readFileSync(PATHS.rawOsm);
  const campusElements = readOsm<OsmElement>(campusBytes);
  const { buildings, ways } = normalize(campusElements, readJson<Overrides>(PATHS.overrides));
  const site = createSite(buildings, ways);
  const bounds = campusBounds();
  const placement = readJson<Placement>(PROPS_PATHS.placement);
  const provenance = readJson<Omit<PropsFile["sources"][number], "sourceRevision">>(PROPS_PATHS.provenance);
  if (provenance.retrievedAt !== info.retrievedAt) {
    throw new Error(`docs/provenance/openstreetmap-props.json retrievedAt must be ${info.retrievedAt}`);
  }

  const props = Object.fromEntries(PROP_TYPES.map((t) => [t, [] as PropRow[]])) as PropsFile["props"];
  const report: PropsReport = {
    fetched: {},
    kept: Object.fromEntries(PROP_TYPES.map((t) => [t, { osm: 0, hand: 0 }])) as PropsReport["kept"],
    dropped: {},
    moved: {},
    treeKinds: { fromLeafType: 0, invented: 0 },
  };
  const count = (record: Record<string, number>, key: string): void => {
    record[key] = (record[key] ?? 0) + 1;
  };
  const add = (type: PropType, x: number, z: number, heading: number, variant: number, size: number, source: PropSource): void => {
    props[type].push([round(x), round(z), heading, variant, size, source]);
    report.kept[type][source ? "hand" : "osm"]++;
  };
  const facingWay = (x: number, z: number): number => {
    const near = site.nearest(x, z, "any");
    return near.distance < 0.05 ? 0 : headingTo(x, z, near.x, near.z);
  };

  const addOsm = (type: PropType, id: string, tags: Record<string, string>, x: number, z: number): void => {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) {
      count(report.dropped, `${type}: outside the playable bounds`);
      return;
    }
    const rejection = osmRejection(site, type, x, z);
    if (rejection) {
      count(report.dropped, `${type}: ${rejection}`);
      return;
    }
    if ((type === "tree" || type === "lamp") && site.nearest(x, z, "path").distance < ON_PATH) {
      const spot = besidePath(site, x, z);
      if (!spot) {
        count(report.dropped, `${type}: on a path with no free spot beside it`);
        return;
      }
      count(report.moved, `${type}: moved from a path centreline to ${ASIDE} m beside it`);
      ({ x, z } = spot);
    }
    if (type === "tree" && inVistaCorridor(x, z)) {
      count(report.dropped, "tree: hidden to keep the Lower Field to Arts view clear (artistic choice)");
      return;
    }
    const seed = hash(id);
    const bearing = Number(tags.direction);
    const heading = tags.direction !== undefined && Number.isFinite(bearing)
      ? round((bearing * Math.PI) / 180, 3)
      : type === "tree" ? round(((seed % 628) / 100), 3) : facingWay(x, z);
    let variant = 0;
    let size = 1;
    if (type === "tree") {
      const tree = treeVariant(tags, seed);
      variant = tree.kind;
      size = round(0.8 + ((seed >>> 8) % 41) / 100);
      report.treeKinds[tree.tagged ? "fromLeafType" : "invented"]++;
    }
    if (type === "bench" && tags.backrest === "no") variant = 1;
    if (type === "rack" && tags.bicycle_parking !== "bollard") {
      variant = 1;
      const capacity = Number(tags.capacity);
      size = Math.max(2, Math.min(8, Math.round((Number.isFinite(capacity) ? capacity : 8) / 2)));
    }
    add(type, x, z, heading, variant, size, 0);
  };

  for (const element of [...elements].sort((a, b) => a.type.localeCompare(b.type) || a.id - b.id)) {
    const type = typeOf(element.tags);
    if (!type) continue;
    count(report.fetched, `${element.type} ${type}`);
    const id = `${element.type}/${element.id}`;
    if (type === "tree_row") {
      const line = (element.geometry ?? []).map(toLocal);
      let carry = 0;
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1]!, line[i]!];
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        for (; carry < length; carry += TREE_ROW_SPACING) {
          addOsm("tree", `${id}/${i}/${carry}`, element.tags, a.x + ((b.x - a.x) * carry) / length, a.z + ((b.z - a.z) * carry) / length);
        }
        carry -= length;
      }
      continue;
    }
    const outline = element.lat === undefined ? element.geometry : [{ lat: element.lat, lon: element.lon! }];
    if (!outline?.length) {
      count(report.dropped, `${type}: no point geometry`);
      continue;
    }
    const points = outline.map(toLocal);
    addOsm(type, id, element.tags,
      points.reduce((sum, p) => sum + p.x, 0) / points.length,
      points.reduce((sum, p) => sum + p.z, 0) / points.length);
  }

  const handVariant = (type: PropType, name: string | undefined, seed: number): { variant: number; size: number } => {
    if (type !== "tree") return { variant: 0, size: 1 };
    const variant = name ? TREE_KINDS.indexOf(name as (typeof TREE_KINDS)[number]) : seed % 3;
    if (variant < 0) throw new Error(`Unknown tree kind ${name}`);
    return { variant, size: round(0.8 + ((seed >>> 8) % 41) / 100) };
  };
  const clearanceFor = (type: PropType): Clearance => (type === "cone" || type === "barrier" ? HAND_WORKS : HAND);

  // Explicit points are authored one by one, so a bad one is an error.
  for (const point of placement.points) {
    if (!point.reason) throw new Error(`A placement point at ${point.x}, ${point.z} has no reason`);
    if (!site.allows(point.x, point.z, clearanceFor(point.type))) {
      throw new Error(`Hand-placed ${point.type} at ${point.x}, ${point.z} is on or beside a road, path or building`);
    }
    if (point.type === "tree" && inVistaCorridor(point.x, point.z)) throw new Error(`Hand-placed tree at ${point.x}, ${point.z} blocks the vista`);
    const { variant, size } = handVariant(point.type, point.variant, hash(`${point.x},${point.z}`));
    const heading = point.heading === undefined ? facingWay(point.x, point.z) : point.heading;
    add(point.type, point.x, point.z, round(heading, 3), variant, size, 1);
  }

  // Runs follow a mapped way and skip spots that break a rule.
  for (const run of placement.runs) {
    const way = ways.find((w) => w.id === run.way);
    if (!way) throw new Error(`Placement run names ${run.way}, which is not a mapped way`);
    let carry = run.spacing / 2;
    let placed = 0;
    for (let i = 0; i + 3 < way.points.length; i += 2) {
      const [ax, az, bx, bz] = [way.points[i]!, way.points[i + 1]!, way.points[i + 2]!, way.points[i + 3]!];
      const length = Math.hypot(bx - ax, bz - az);
      for (; carry < length; carry += run.spacing) {
        const [ux, uz] = [(bx - ax) / length, (bz - az) / length];
        // Right of travel with +x east and +z south is (-uz, ux).
        const x = round(ax + ux * carry - uz * run.offset * run.side);
        const z = round(az + uz * carry + ux * run.offset * run.side);
        const crowded = props[run.type].some((p) => Math.hypot(p[0] - x, p[1] - z) < (RUN_SPACING_MIN[run.type] ?? 3));
        if (crowded) count(report.dropped, `${run.type} (hand run): one is already nearby`);
        else if (!site.allows(x, z, clearanceFor(run.type))) count(report.dropped, `${run.type} (hand run): too close to a road, path or building`);
        else if (run.type === "tree" && inVistaCorridor(x, z)) count(report.dropped, "tree (hand run): in the vista corridor");
        else {
          const { variant, size } = handVariant(run.type, undefined, hash(`${x},${z}`));
          add(run.type, x, z, facingWay(x, z), variant, size, 1);
          placed++;
        }
      }
      carry -= length;
    }
    if (!placed) throw new Error(`Placement run along ${run.way} (${run.type}) places nothing; remove or change it`);
  }

  // Sign text comes only from OSM name tags.
  const named = new Map(campusElements.map((e) => [`${e.type}/${e.id}`, e]));
  const signs: Sign[] = placement.signs.map((sign) => {
    if (!site.allows(sign.x, sign.z, HAND)) throw new Error(`Sign at ${sign.x}, ${sign.z} is on or beside a road, path or building`);
    const entries: SignEntry[] = sign.to.map((id) => {
      const element = named.get(id);
      const tags = element?.tags ?? {};
      const fr = tags["name:fr"] ?? tags.name;
      if (!fr) throw new Error(`Sign destination ${id} has no OSM name`);
      const en = tags["name:en"] ?? (tags.name && tags.name !== fr ? tags.name : null);
      const outline = element!.geometry ?? element!.members?.flatMap((m) => m.geometry ?? []) ?? [];
      const points = outline.map(toLocal);
      return {
        id, fr, en,
        x: round(points.reduce((sum, p) => sum + p.x, 0) / points.length, 1),
        z: round(points.reduce((sum, p) => sum + p.z, 0) / points.length, 1),
      };
    });
    return { x: sign.x, z: sign.z, heading: sign.heading, entries };
  });

  const file: PropsFile = {
    schema: PROPS_SCHEMA,
    sources: [{
      ...provenance,
      sourceRevision: `OSM data as of ${info.osmTimestamp}; props input sha256 ${sha(rawBytes)}; ways, footprints and names from campus input sha256 ${sha(campusBytes)}`,
    }],
    placementNotice: placement.notice,
    props,
    signs,
  };
  return { file, json: `${JSON.stringify(file)}\n`, report, info };
}
