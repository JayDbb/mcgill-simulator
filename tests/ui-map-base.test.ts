/** FEAT-105.1: cached campus map base raster. */
import { afterEach, describe, expect, it } from "vitest";
import { MapBaseRaster } from "../src/ui/mapBase.ts";
import { flatWorld } from "./helpers.ts";

function installCanvasDom(): void {
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement(tag: string) {
        if (tag !== "canvas") throw new Error(`unexpected element ${tag}`);
        const canvas: {
          width: number;
          height: number;
          getContext: () => object;
        } = {
          width: 0,
          height: 0,
          getContext: () => ({
            canvas,
            fillStyle: "",
            strokeStyle: "",
            lineWidth: 1,
            lineCap: "",
            lineJoin: "",
            fillRect() {},
            beginPath() {},
            moveTo() {},
            lineTo() {},
            closePath() {},
            fill() {},
            stroke() {},
          }),
        };
        return canvas;
      },
    },
  });
}

describe("FEAT-105.1 map base raster", () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "document");
  });

  it("rasterizes the world bounds once into a reusable canvas", () => {
    installCanvasDom();
    const world = flatWorld();
    const base = new MapBaseRaster(world);
    expect(base.canvas.width).toBeGreaterThan(0);
    expect(base.canvas.height).toBeGreaterThan(0);
    expect(base.frame.minX).toBe(world.bounds.minX);
    expect(base.frame.minZ).toBe(world.bounds.minZ);
    expect(base.frame.pixelsPerMetre).toBeGreaterThan(0);
    expect(base.source()).toBe(base.canvas);
  });

  it("keeps the canvas as the source when createImageBitmap is missing", async () => {
    installCanvasDom();
    Reflect.deleteProperty(globalThis, "createImageBitmap");
    const base = new MapBaseRaster(flatWorld());
    await expect(base.warmBitmap()).resolves.toBeDefined();
    expect(base.source()).toBe(base.canvas);
  });
});
