/**
 * Local metric frame shared by the pipeline, the world and the map.
 * Axes follow Three.js: +x east, +y up, +z south. Units are metres.
 * See docs/coordinates.md.
 */
export interface LatLon {
  lat: number;
  lon: number;
}

export interface LocalXZ {
  x: number;
  z: number;
}

/**
 * A fixed point on Lower Field (the rounded vertex average of OSM way 19912775, not its
 * area centroid). Changing it invalidates every pack.
 */
export const ORIGIN: Readonly<LatLon> = { lat: 45.50376, lon: -73.57551 };

/** Download and playable area, WGS84 degrees. */
/** North includes Percival Molson Stadium field (FEAT-201.8 / FEAT-215.5); was 45.5095, then 45.5113; 45.5122 includes the tennis courts (FEAT-221). */
export const CAMPUS_BBOX = { south: 45.5005, west: -73.585, north: 45.5122, east: -73.571 } as const;

const WGS84_A = 6378137;
const WGS84_E2 = 0.00669437999014;
const RAD = Math.PI / 180;

function metresPerDegree(latDeg: number): { lat: number; lon: number } {
  const sin = Math.sin(latDeg * RAD);
  const w = 1 - WGS84_E2 * sin * sin;
  const meridional = (WGS84_A * (1 - WGS84_E2)) / (w * Math.sqrt(w));
  const primeVertical = WGS84_A / Math.sqrt(w);
  return { lat: meridional * RAD, lon: primeVertical * Math.cos(latDeg * RAD) * RAD };
}

// An equirectangular approximation at the origin. The error stays well under a metre
// across the campus bounds, which tests/coords.test.ts checks.
const SCALE = metresPerDegree(ORIGIN.lat);

export function toLocal({ lat, lon }: LatLon): LocalXZ {
  return { x: (lon - ORIGIN.lon) * SCALE.lon, z: (ORIGIN.lat - lat) * SCALE.lat };
}

export function toLatLon({ x, z }: LocalXZ): LatLon {
  return { lat: ORIGIN.lat - z / SCALE.lat, lon: ORIGIN.lon + x / SCALE.lon };
}

export interface Bounds {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

export function campusBounds(): Bounds {
  const nw = toLocal({ lat: CAMPUS_BBOX.north, lon: CAMPUS_BBOX.west });
  const se = toLocal({ lat: CAMPUS_BBOX.south, lon: CAMPUS_BBOX.east });
  return { minX: nw.x, minZ: nw.z, maxX: se.x, maxZ: se.z };
}
