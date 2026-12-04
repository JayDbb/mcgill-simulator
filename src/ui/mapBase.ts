import type { WorldData } from "../world/types.ts";
import { MAP_STYLE, rasterize, type MapFrame, type MapStyle } from "./mapDraw.ts";

/** One campus-wide map raster shared by the minimap and full map (SPEC §10.5). */
export class MapBaseRaster {
  readonly canvas: HTMLCanvasElement;
  readonly frame: MapFrame;
  readonly style: MapStyle;
  private bitmapPromise: Promise<ImageBitmap> | null = null;
  private bitmap: ImageBitmap | null = null;

  constructor(world: WorldData, style: MapStyle = MAP_STYLE, maxSize = 2048) {
    const { minX, minZ, maxX, maxZ } = world.bounds;
    const raster = rasterize(world, minX, minZ, maxX - minX, maxZ - minZ, maxSize, style);
    this.canvas = raster.canvas;
    this.frame = raster.frame;
    this.style = style;
  }

  /** Prefer ImageBitmap when available; fall back to the source canvas. */
  source(): CanvasImageSource {
    return this.bitmap ?? this.canvas;
  }

  /** Decode the canvas into an ImageBitmap once (SPEC recommendation). */
  async warmBitmap(): Promise<ImageBitmap> {
    if (this.bitmap) return this.bitmap;
    if (!this.bitmapPromise) {
      this.bitmapPromise = Promise.resolve().then(() => createImageBitmap(this.canvas)).then((bitmap) => {
        this.bitmap = bitmap;
        return bitmap;
      });
    }
    // A browser without createImageBitmap, or a failed decode, keeps drawing from the canvas.
    return this.bitmapPromise.catch(() => this.canvas as unknown as ImageBitmap);
  }
}
