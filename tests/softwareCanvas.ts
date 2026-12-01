/**
 * The part of a 2D canvas that `drawWorld` uses, drawn without antialiasing into one palette
 * index per pixel. A pixel is painted when its centre is inside. Only basic arithmetic is
 * used, so every machine gets the same raster, unlike a browser's canvas.
 */
type Path = { points: number[]; closed: boolean }[];

export function softwareRaster(
  draw: () => { width: number; height: number },
): { pixels: Uint8Array; width: number; height: number } {
  const palette: string[] = [];
  let pixels = new Uint8Array(0);
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => {
      const { width, height } = canvas;
      pixels = new Uint8Array(width * height);
      let path: Path = [];
      const index = (color: string): number => {
        if (!palette.includes(color)) palette.push(color);
        return palette.indexOf(color) + 1;
      };
      /** Paints the pixels of row `y` whose centres lie in [from, to]. */
      const span = (y: number, from: number, to: number, value: number): void => {
        const first = Math.max(0, Math.ceil(from - 0.5));
        const last = Math.min(width - 1, Math.floor(to - 0.5));
        if (first <= last) pixels.fill(value, y * width + first, y * width + last + 1);
      };
      const ctx = {
        canvas, fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "butt", lineJoin: "miter",
        fillRect(x: number, y: number, w: number, h: number): void {
          for (let row = Math.max(0, y); row < Math.min(height, y + h); row++) span(row, x, x + w, index(ctx.fillStyle));
        },
        beginPath(): void { path = []; },
        moveTo(x: number, y: number): void { path.push({ points: [x, y], closed: false }); },
        lineTo(x: number, y: number): void { path.at(-1)!.points.push(x, y); },
        closePath(): void { path.at(-1)!.closed = true; },
        fill(rule: string): void {
          if (rule !== "evenodd") throw new Error("only even-odd fills are drawn");
          const value = index(ctx.fillStyle);
          const rows = new Map<number, number[]>();
          for (const { points: p } of path) {
            for (let i = 0; i < p.length; i += 2) {
              const j = (i + 2) % p.length;
              const [ax, ay, bx, by] = [p[i]!, p[i + 1]!, p[j]!, p[j + 1]!];
              const low = Math.max(0, Math.ceil(Math.min(ay, by) - 0.5));
              for (let row = low; row < height && row + 0.5 < Math.max(ay, by); row++) {
                const x = ax + ((row + 0.5 - ay) * (bx - ax)) / (by - ay);
                const list = rows.get(row);
                if (list) list.push(x);
                else rows.set(row, [x]);
              }
            }
          }
          for (const [row, xs] of rows) {
            xs.sort((a, b) => a - b);
            for (let i = 0; i + 1 < xs.length; i += 2) span(row, xs[i]!, xs[i + 1]!, value);
          }
        },
        /** Round caps and joins: every pixel within half the width of a segment. */
        stroke(): void {
          if (ctx.lineCap !== "round" || ctx.lineJoin !== "round") throw new Error("only round strokes are drawn");
          const value = index(ctx.strokeStyle);
          const reach = ctx.lineWidth / 2;
          for (const { points: p, closed } of path) {
            const n = p.length / 2;
            for (let k = 0; k < (closed ? n : n - 1); k++) {
              const j = (k + 1) % n;
              const [ax, ay, bx, by] = [p[k * 2]!, p[k * 2 + 1]!, p[j * 2]!, p[j * 2 + 1]!];
              const [dx, dy] = [bx - ax, by - ay];
              const lengthSquared = dx * dx + dy * dy;
              for (let row = Math.max(0, Math.floor(Math.min(ay, by) - reach)); row < Math.min(height, Math.max(ay, by) + reach + 1); row++) {
                for (let col = Math.max(0, Math.floor(Math.min(ax, bx) - reach)); col < Math.min(width, Math.max(ax, bx) + reach + 1); col++) {
                  const [px, py] = [col + 0.5 - ax, row + 0.5 - ay];
                  const t = lengthSquared ? Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared)) : 0;
                  if ((px - t * dx) ** 2 + (py - t * dy) ** 2 <= reach * reach) pixels[row * width + col] = value;
                }
              }
            }
          }
        },
      };
      return ctx;
    },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => canvas } });
  try {
    const { width, height } = draw();
    return { pixels, width, height };
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}
