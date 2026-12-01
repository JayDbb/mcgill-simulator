/** Reads windows of the remote cloud-optimized GeoTIFF with HTTP range requests. */
import { fromUrl } from "geotiff";
import { SOURCE_EPSG } from "./projection.ts";
import type { RasterWindow } from "./raster.ts";

const MOSAIC = "https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/9_2-mosaic-1m";
export const SOURCE_URL = `${MOSAIC}-dtm.tif`;
/** The surface model of the same STAC item, on the same grid. */
export const SURFACE_URL = `${MOSAIC}-dsm.tif`;

export interface SourceVersion {
  etag: string | null;
  lastModified: string | null;
  bytes: number;
}

export async function sourceVersion(url = SOURCE_URL): Promise<SourceVersion> {
  const response = await fetch(url, { method: "HEAD", headers: { "User-Agent": "campus-sim-dev/0.1" } });
  if (!response.ok) throw new Error(`Elevation source is unavailable: ${response.status}`);
  return {
    etag: response.headers.get("etag"),
    lastModified: response.headers.get("last-modified"),
    bytes: Number(response.headers.get("content-length")),
  };
}

export async function openSource(url = SOURCE_URL) {
  const tiff = await fromUrl(url, { headers: { "User-Agent": "campus-sim-dev/0.1" } });
  const image = await tiff.getImage(0);
  const keys = image.getGeoKeys() as { ProjectedCSTypeGeoKey?: number; GTRasterTypeGeoKey?: number };
  if (keys.ProjectedCSTypeGeoKey !== SOURCE_EPSG) {
    throw new Error(`Expected EPSG:${SOURCE_EPSG}, the file says ${keys.ProjectedCSTypeGeoKey}`);
  }
  const [originX, originY] = image.getOrigin() as [number, number];
  const [stepX, stepY] = image.getResolution() as [number, number];
  const resX = Math.abs(stepX);
  const resY = Math.abs(stepY);
  // In "pixel is point" files the tie point is a pixel centre, not a corner.
  const shift = keys.GTRasterTypeGeoKey === 2 ? 0.5 : 0;
  const left = originX - shift * resX;
  const top = originY + shift * resY;
  const noData = image.getGDALNoData();

  /** The window of whole pixels covering the projected box, plus a margin. */
  return async function read(minE: number, minN: number, maxE: number, maxN: number, margin = 4): Promise<RasterWindow> {
    const c0 = Math.floor((minE - left) / resX) - margin;
    const c1 = Math.ceil((maxE - left) / resX) + margin;
    const r0 = Math.floor((top - maxN) / resY) - margin;
    const r1 = Math.ceil((top - minN) / resY) + margin;
    if (c0 < 0 || r0 < 0 || c1 > image.getWidth() || r1 > image.getHeight()) {
      throw new Error("The requested window leaves the elevation file");
    }
    const [band] = (await image.readRasters({ window: [c0, r0, c1, r1] })) as unknown as [ArrayLike<number>];
    return {
      left: left + c0 * resX,
      top: top - r0 * resY,
      resX,
      resY,
      cols: c1 - c0,
      rows: r1 - r0,
      noData,
      data: Float32Array.from(band),
    };
  };
}
