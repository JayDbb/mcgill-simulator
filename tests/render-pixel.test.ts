/** ART-102: internal size, colour grade, brightness banding, dither and the saved choice. */
import { describe, expect, it } from "vitest";
import {
  BAYER,
  LEVELS,
  LUT_SIZE,
  MAX_LINES,
  MIN_LINES,
  bandColor,
  gradeColor,
  gradeLut,
  luma,
  measuredProfile,
  pixelPreference,
  pixelSize,
  quantize,
  type Rgb,
} from "../src/render/layers/pixelMath.ts";
import { PALETTE } from "../src/render/tokens.ts";

const rgb = (hex: string): Rgb => {
  const v = Number.parseInt(hex.slice(1), 16);
  return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
};
const grid: Rgb[] = [];
for (let r = 0; r <= 8; r++) {
  for (let g = 0; g <= 8; g++) {
    for (let b = 0; b <= 8; b++) grid.push([r / 8, g / 8, b / 8]);
  }
}

describe("pixel size", () => {
  it.each([
    [1280, 720, 1, 2, 640, 360],
    [1920, 1080, 1, 3, 640, 360],
    [2560, 1440, 1, 3, 854, 480],
    [1440, 900, 1, 2, 720, 450],
    // A 125% desktop: the scale is whole in physical pixels, not CSS pixels.
    [1536, 864, 1.25, 3, 640, 360],
    [1280, 720, 2, 3, 854, 480],
  ])("%ix%i at ratio %f scales by %i", (w, h, ratio, scale, width, height) => {
    expect(pixelSize(w, h, ratio)).toMatchObject({ scale, width, height });
  });

  it("covers any window with whole art pixels and under one pixel of overflow", () => {
    for (const ratio of [1, 1.25, 1.5, 1.75, 2, 3]) {
      for (let h = MIN_LINES; h <= 1500; h += 7) {
        const w = Math.round(h * 1.7) + 1;
        const size = pixelSize(w, h, ratio);
        expect(Number.isInteger(size.scale)).toBe(true);
        expect(size.cssWidth * ratio).toBeCloseTo(size.width * size.scale);
        expect(size.cssHeight * ratio).toBeCloseTo(size.height * size.scale);
        const over = size.height * size.scale - Math.round(h * ratio);
        expect(over).toBeGreaterThanOrEqual(0);
        expect(over).toBeLessThan(size.scale);
        expect(size.height).toBeGreaterThanOrEqual(MIN_LINES);
        // Only the short-window fallback may pass the top of the range.
        if (size.height > MAX_LINES) expect(h * ratio).toBeLessThan(MIN_LINES * 2);
      }
    }
  });

  it("uses fewer, larger art pixels when a quality level asks for fewer lines (PERF-501.3)", () => {
    // 270 lines is Low: a 720p window is drawn at 240 lines and a 1080p window at 270.
    expect(pixelSize(1280, 720, 1, 270)).toMatchObject({ scale: 3, width: 427, height: 240 });
    expect(pixelSize(1920, 1080, 1, 270)).toMatchObject({ scale: 4, width: 480, height: 270 });
    expect(pixelSize(1280, 720, 1, MAX_LINES)).toEqual(pixelSize(1280, 720, 1));
  });

  it("survives an empty window", () => {
    expect(pixelSize(0, 0, 0)).toMatchObject({ scale: 1, width: 1, height: 1 });
  });
});

describe("colour grade", () => {
  it("stays subtle: no channel moves more than 14/255", () => {
    for (const color of grid) {
      const graded = gradeColor(color);
      graded.forEach((v, i) => expect(Math.abs(v - color[i]!) * 255).toBeLessThanOrEqual(14));
    }
  });

  it("cools and lifts the shadows toward the blue-hour palette", () => {
    const [r, g, b] = gradeColor([0, 0, 0]);
    expect(b).toBeGreaterThan(g);
    expect(b).toBeGreaterThan(r);
    expect(b).toBeLessThan(rgb(PALETTE.skyTop)[2]);
  });

  it("keeps warm window light warm and the accent red red", () => {
    const [wr, wg, wb] = gradeColor(rgb(PALETTE.warmLight));
    expect(wr).toBeGreaterThan(wg);
    expect(wg - wb).toBeGreaterThan(0.25);
    const [ar, ag, ab] = gradeColor(rgb(PALETTE.accent));
    expect(ar - Math.max(ag, ab)).toBeGreaterThan(0.5);
  });

  it("keeps greys in brightness order", () => {
    let last = -1;
    for (let v = 0; v <= 255; v++) {
      const y = luma(gradeColor([v / 255, v / 255, v / 255]));
      expect(y).toBeGreaterThanOrEqual(last);
      last = y;
    }
  });

  it("bakes the same rule into the lookup cube, red fastest", () => {
    const lut = gradeLut();
    expect(lut.length).toBe(LUT_SIZE ** 3 * 4);
    const [r, g, b] = [5, 11, 29];
    const offset = (b * LUT_SIZE * LUT_SIZE + g * LUT_SIZE + r) * 4;
    const expected = gradeColor([r / 31, g / 31, b / 31]).map((v) => Math.round(v * 255));
    expect([...lut.slice(offset, offset + 4)]).toEqual([...expected, 255]);
  });
});

describe("limited palette and dither", () => {
  it("steps brightness to a fixed set of levels", () => {
    const seen = new Set(Array.from({ length: 1000 }, (_, i) => quantize(i / 999)));
    expect(seen.size).toBe(LEVELS);
  });

  it("leaves hue alone, so near-identical greys do not turn purple or teal", () => {
    for (const color of grid) {
      const banded = bandColor(color);
      if (banded.some((v) => v === 0 || v === 1)) continue;
      expect(banded[0] - banded[1]).toBeCloseTo(color[0] - color[1]);
      expect(banded[2] - banded[1]).toBeCloseTo(color[2] - color[1]);
    }
  });

  it("uses sixteen distinct thresholds around plain rounding", () => {
    expect(new Set(BAYER).size).toBe(16);
    expect(BAYER.reduce((a, b) => a + b) / 16).toBeCloseTo(0.5);
    expect(Math.min(...BAYER)).toBeGreaterThan(0.25);
    expect(Math.max(...BAYER)).toBeLessThan(0.75);
  });

  it("never dithers a colour that is already on a step", () => {
    for (let step = 0; step < LEVELS; step++) {
      const value = step / (LEVELS - 1);
      for (const threshold of BAYER) expect(quantize(value, threshold)).toBeCloseTo(value);
    }
  });
});

describe("pixel look setting", () => {
  it("is on by default and remembers off", () => {
    expect(pixelPreference(null, null)).toBe(true);
    expect(pixelPreference(null, "off")).toBe(false);
    expect(pixelPreference(null, "on")).toBe(true);
    expect(pixelPreference(null, "nonsense")).toBe(true);
  });

  it("lets the query override the saved choice", () => {
    expect(pixelPreference("off", "on")).toBe(false);
    expect(pixelPreference("on", "off")).toBe(true);
    expect(pixelPreference("maybe", "off")).toBe(false);
  });
});

describe("PERF-501.3 measurement overrides", () => {
  const base = { maxLines: 480, samples: 4 };
  it("leave the profile alone without a query or with nonsense", () => {
    expect(measuredProfile(base, new URLSearchParams(""))).toBe(base);
    expect(measuredProfile(base, new URLSearchParams("lines=abc&samples=3"))).toBe(base);
    expect(measuredProfile(base, new URLSearchParams("lines=10&samples=-1"))).toBe(base);
  });
  it("replace the internal line count and the multisample count", () => {
    expect(measuredProfile(base, new URLSearchParams("lines=270"))).toEqual({ maxLines: 270, samples: 4 });
    expect(measuredProfile(base, new URLSearchParams("samples=0"))).toEqual({ maxLines: 480, samples: 0 });
    expect(measuredProfile(base, new URLSearchParams("lines=360&samples=2"))).toEqual({ maxLines: 360, samples: 2 });
  });
});
