/** Semantic checks shared by the CI validator and the browser loader. */
import { ARCHETYPES, BARRIER_KINDS, TAGGED_ROOF_SHAPES, TAGGED_ROOFS, TAGGED_WALLS, type WorldData } from "../world/types.ts";
import { SCHEMA_VERSION, type Manifest } from "./schema.ts";

/** Buildings the pack must contain, by OSM id. */
export const REQUIRED_BUILDINGS: Record<string, string> = { "way/21340756": "Arts Building" };

/** Footprints crossing the download edge may extend this far past the bounds. */
const EDGE_MARGIN = 400;

export async function sha256(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function validateWorld(world: WorldData, manifest: Manifest): string[] {
  const errors: string[] = [];
  const { bounds, terrain } = world;
  if (manifest.schema !== SCHEMA_VERSION) errors.push(`manifest schema ${manifest.schema} is not ${SCHEMA_VERSION}`);

  if (terrain.cols < 2 || terrain.rows < 2 || !(terrain.cellSize > 0)) errors.push("terrain grid is degenerate");
  if (terrain.heights.length !== terrain.cols * terrain.rows) errors.push("terrain size does not match cols x rows");
  if (terrain.heights.some((h) => !Number.isFinite(h))) errors.push("terrain has non-finite heights");
  if (
    terrain.minX > bounds.minX || terrain.minZ > bounds.minZ ||
    terrain.minX + (terrain.cols - 1) * terrain.cellSize < bounds.maxX ||
    terrain.minZ + (terrain.rows - 1) * terrain.cellSize < bounds.maxZ
  ) errors.push("terrain does not cover the bounds");

  const finite = (values: number[]): boolean => values.every(Number.isFinite);
  const boundsKeys = ["minX", "minZ", "maxX", "maxZ"] as const;
  if (!finite(boundsKeys.map((k) => bounds[k])) || !(bounds.minX < bounds.maxX && bounds.minZ < bounds.maxZ)) {
    errors.push("bounds are invalid");
  }
  if (boundsKeys.some((k) => bounds[k] !== manifest.bounds[k])) errors.push("manifest and pack disagree on bounds");
  if (!finite([world.origin.lat, world.origin.lon]) ||
    world.origin.lat !== manifest.origin.lat || world.origin.lon !== manifest.origin.lon) {
    errors.push("manifest and pack disagree on origin");
  }
  if (!finite([terrain.minX, terrain.minZ, terrain.cellSize])) errors.push("terrain placement is not finite");
  if (!Number.isInteger(terrain.cols) || !Number.isInteger(terrain.rows)) errors.push("terrain size is not an integer");
  if (typeof terrain.synthetic !== "boolean") errors.push("terrain synthetic flag is not a boolean");
  if (!terrain.synthetic && !Number.isFinite(terrain.originElevation)) errors.push("real terrain has no origin elevation");
  // The campus spans well under this relief; a larger value means wrong units or NoData.
  if (terrain.heights.some((h) => Math.abs(h) > 300)) errors.push("terrain heights are implausible");

  const ids = new Set<string>();
  for (const item of [...world.buildings, ...world.ways, ...world.areas, ...(world.barriers ?? [])]) {
    if (ids.has(item.id)) errors.push(`duplicate id ${item.id}`);
    ids.add(item.id);
  }

  const inRange = (line: Float32Array): boolean =>
    line.every((v, i) => {
      const [low, high] = i % 2 === 0 ? [bounds.minX, bounds.maxX] : [bounds.minZ, bounds.maxZ];
      return Number.isFinite(v) && v >= low - EDGE_MARGIN && v <= high + EDGE_MARGIN;
    });
  for (const item of [...world.buildings, ...world.areas]) {
    if (!item.rings.length) errors.push(`${item.id}: no rings`);
    for (const ring of item.rings) {
      if (ring.length < 6) errors.push(`${item.id}: ring has fewer than 3 points`);
      if (ring.length % 2 !== 0) errors.push(`${item.id}: ring has an unpaired coordinate`);
      if (!ring.every(Number.isFinite)) errors.push(`${item.id}: non-finite coordinates`);
      // Areas such as large parks can legitimately reach far past the bounds.
      if ("height" in item && !inRange(ring)) errors.push(`${item.id}: coordinates out of range`);
    }
  }
  for (const building of world.buildings) {
    if (!(building.height > 0 && building.height < 400)) errors.push(`${building.id}: implausible height ${building.height}`);
  }
  for (const building of world.buildings) {
    if (typeof building.solid !== "boolean") errors.push(`${building.id}: solid is not a boolean`);
    if (!["override", "height-tag", "surface-model", "levels-tag", "default"].includes(building.heightSource)) errors.push(`${building.id}: unknown heightSource`);
  }
  for (const { id, style } of world.buildings) {
    if (!style) {
      errors.push(`${id}: no facade classification`);
      continue;
    }
    const unknown = (values: readonly string[], value: string | undefined): boolean => value !== undefined && !values.includes(value);
    if (!ARCHETYPES.includes(style.archetype)) errors.push(`${id}: unknown archetype`);
    if (unknown(TAGGED_ROOF_SHAPES, style.roofShape)) errors.push(`${id}: unknown roof shape`);
    if (unknown(TAGGED_WALLS, style.wall)) errors.push(`${id}: unknown wall material`);
    if (unknown(TAGGED_ROOFS, style.roofMaterial)) errors.push(`${id}: unknown roof material`);
  }
  for (const area of world.areas) if (!["green", "pitch"].includes(area.kind)) errors.push(`${area.id}: unknown area kind`);
  for (const way of world.ways) {
    if (!["road", "path", "steps"].includes(way.kind)) errors.push(`${way.id}: unknown way kind`);
    if (way.points.length < 4 || way.points.length % 2 !== 0 || way.points.some((v) => !Number.isFinite(v))) errors.push(`${way.id}: invalid polyline`);
  }
  for (const barrier of world.barriers ?? []) {
    if (!BARRIER_KINDS.includes(barrier.kind)) errors.push(`${barrier.id}: unknown barrier kind`);
    if (!(barrier.height > 0 && barrier.height <= 12)) errors.push(`${barrier.id}: implausible height ${barrier.height}`);
    if (!["tag", "default"].includes(barrier.heightSource)) errors.push(`${barrier.id}: unknown heightSource`);
    const { points } = barrier;
    if (points.length < 4 || points.length % 2 !== 0 || !inRange(points)) errors.push(`${barrier.id}: invalid polyline`);
  }
  for (const [id, name] of Object.entries(REQUIRED_BUILDINGS)) {
    if (!world.buildings.some((b) => b.id === id)) errors.push(`required building missing: ${name} (${id})`);
  }

  const counts = { buildings: world.buildings.length, ways: world.ways.length, areas: world.areas.length, barriers: world.barriers?.length };
  if (manifest.counts.barriers !== counts.barriers) errors.push(`manifest says ${manifest.counts.barriers} barriers, pack has ${counts.barriers}`);
  for (const key of ["buildings", "ways", "areas"] as const) {
    if (counts[key] !== manifest.counts[key]) errors.push(`manifest says ${manifest.counts[key]} ${key}, pack has ${counts[key]}`);
  }
  if (terrain.synthetic !== manifest.terrainSynthetic) errors.push("manifest and pack disagree on synthetic terrain");

  if (!manifest.sources.length) errors.push("no data provenance recorded");
  for (const source of manifest.sources) {
    for (const field of ["sourceName", "sourceUrl", "license", "retrievedAt"] as const) {
      if (!source[field]) errors.push(`provenance is missing ${field}`);
    }
    if (!source.transformations?.length) errors.push(`provenance for ${source.sourceName} lists no transformations`);
  }
  return errors;
}
