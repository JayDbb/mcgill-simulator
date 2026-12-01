/** Writes small 8-bit RGB PNGs, for the annotated crops saved with the reports. */
import { crc32, deflateSync } from "node:zlib";

const chunk = (type: string, body: Buffer): Buffer => {
  const named = Buffer.concat([Buffer.from(type, "latin1"), body]);
  const out = Buffer.alloc(named.length + 8);
  out.writeUInt32BE(body.length, 0);
  named.copy(out, 4);
  out.writeUInt32BE(crc32(named), named.length + 4);
  return out;
};

export function writePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head[8] = 8;
  head[9] = 2;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * A crop of a brightness picture, enlarged by whole pixels, with the marked pixels painted red and
 * a yellow one-pixel frame so that the crop reads as a figure.
 */
export function annotatedCrop(
  luma: Float32Array, width: number, at: { x: number; y: number; w: number; h: number }, scale: number, marks: Uint16Array,
): Buffer {
  const [W, H] = [at.w * scale, at.h * scale];
  const rgb = new Uint8Array(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const source = (at.y + Math.floor(y / scale)) * width + at.x + Math.floor(x / scale);
      const v = luma[source]!;
      const o = (y * W + x) * 3;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) [rgb[o], rgb[o + 1], rgb[o + 2]] = [255, 255, 0];
      else if (marks[source]! > 0) [rgb[o], rgb[o + 1], rgb[o + 2]] = [255, 40, 40];
      else [rgb[o], rgb[o + 1], rgb[o + 2]] = [v, v, v];
    }
  }
  return writePng(W, H, rgb);
}
