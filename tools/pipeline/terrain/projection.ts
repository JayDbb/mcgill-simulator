/**
 * WGS84 / NAD83(CSRS) latitude and longitude to the elevation source's EPSG:3979.
 * No datum shift is applied: the two datums differ by roughly 1-2 m horizontally here.
 */
import proj4 from "proj4";
import type { LatLon } from "../../../src/core/coords.ts";

export const SOURCE_EPSG = 3979;
export const EPSG_3979 =
  "+proj=lcc +lat_0=49 +lon_0=-95 +lat_1=49 +lat_2=77 +x_0=0 +y_0=0 +ellps=GRS80 +units=m +no_defs";

const forward = proj4("+proj=longlat +ellps=GRS80 +no_defs", EPSG_3979);

export function toSource({ lat, lon }: LatLon): { e: number; n: number } {
  const [e, n] = forward.forward([lon, lat]) as [number, number];
  return { e, n };
}
