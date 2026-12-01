/** A north-up window of the source elevation raster, and the one way it is sampled. */
export interface RasterWindow {
  /** Projected coordinates of the outer corner of the upper-left pixel. */
  left: number;
  top: number;
  /** Pixel sizes in metres, both positive. */
  resX: number;
  resY: number;
  cols: number;
  rows: number;
  noData: number | null;
  /** Row-major, north to south. */
  data: Float32Array;
}

/**
 * Bilinear interpolation between the four surrounding pixel centres. Returns null
 * if any of them is missing, so gaps are never filled silently.
 */
export function sampleWindow(window: RasterWindow, e: number, n: number): number | null {
  const x = (e - window.left) / window.resX - 0.5;
  const y = (window.top - n) / window.resY - 0.5;
  const col = Math.floor(x);
  const row = Math.floor(y);
  if (col < 0 || row < 0 || col + 1 >= window.cols || row + 1 >= window.rows) return null;
  const fx = x - col;
  const fy = y - row;
  const values: number[] = [];
  for (const [r, c] of [[row, col], [row, col + 1], [row + 1, col], [row + 1, col + 1]] as const) {
    const value = window.data[r * window.cols + c]!;
    if (!Number.isFinite(value) || value === window.noData) return null;
    values.push(value);
  }
  const [nw, ne, sw, se] = values as [number, number, number, number];
  return (nw * (1 - fx) + ne * fx) * (1 - fy) + (sw * (1 - fx) + se * fx) * fy;
}
