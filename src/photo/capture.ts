/**
 * Saving a photo: the game canvas as drawn (pixel look and all), enlarged by a whole number so
 * the pixels stay sharp, with one small credit line at the foot. The credit is part of the picture
 * on purpose: Map data (c) OpenStreetMap contributors (ODbL) and the NRCan HRDEM elevation data
 * (Open Government Licence - Canada 2.0) must travel with it.
 */

export interface CreditText {
  product: string;
  unofficial: string;
  mapData: string;
  contributors: string;
  /** "Elevation: NRCan HRDEM (Open Government Licence – Canada 2.0)" */
  elevation: string;
}

/** The line drawn on the picture. */
export function creditLine({ product, unofficial, mapData, contributors, elevation }: CreditText): string {
  return `${product} (${unofficial}) · ${mapData} ${contributors} (ODbL) · ${elevation}`;
}

/** The picture is at least this tall, in pixels, unless the canvas already is. */
export const MIN_HEIGHT = 1080;
/** And never wider than this, so a large canvas is not enlarged further. */
export const MAX_WIDTH = 4096;

/** The whole-number enlargement of a canvas, and the picture's size. */
export function outputSize(width: number, height: number): { scale: number; width: number; height: number } {
  let scale = Math.max(1, Math.ceil(MIN_HEIGHT / Math.max(1, height)));
  while (scale > 1 && width * scale > MAX_WIDTH) scale -= 1;
  return { scale, width: width * scale, height: height * scale };
}

/** `mcgill-simulator-20261201-153045.png`, in local time. */
export function photoFileName(date: Date): string {
  const two = (value: number): string => String(value).padStart(2, "0");
  const day = `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}`;
  const time = `${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}`;
  return `mcgill-simulator-${day}-${time}.png`;
}

/**
 * The canvas as a picture with its credit. Call it in the same task as the draw: a WebGL canvas
 * does not keep its picture after that.
 */
export function composePhoto(source: HTMLCanvasElement, credit: string): HTMLCanvasElement {
  const size = outputSize(source.width, source.height);
  const out = document.createElement("canvas");
  out.width = size.width;
  out.height = size.height;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("No 2D canvas to compose the photo");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0, size.width, size.height);
  const fontSize = Math.max(12, Math.min(26, Math.round(size.height / 72)));
  ctx.font = `${fontSize}px "IBM Plex Sans", "Segoe UI", sans-serif`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "right";
  const margin = Math.round(fontSize * 0.8);
  const x = size.width - margin;
  const y = size.height - margin;
  // A soft dark edge keeps it readable on snow and on dark walls alike, without a bar across the picture.
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(2, Math.round(fontSize / 5));
  ctx.strokeStyle = "rgba(20, 24, 38, 0.7)";
  ctx.strokeText(credit, x, y);
  ctx.fillStyle = "rgba(223, 230, 242, 0.88)";
  ctx.fillText(credit, x, y);
  return out;
}

export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture could not be encoded"))), "image/png");
  });
}

/** Hands the file to the browser's downloads. */
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
