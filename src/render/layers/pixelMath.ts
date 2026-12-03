/** Pure rules of the pixel look (ART-102): internal size, colour grade, optional dither, setting. */
import { PALETTE } from "../tokens.ts";

/** The most internal lines wanted: the top of the art direction's 360-480 range. */
export const MAX_LINES = 480;
/** On short windows a larger scale would be too coarse, so the next smaller one is used. */
export const MIN_LINES = 300;

/**
 * Measurement only (PERF-501.3): `?lines=N` and `?samples=N` replace a quality level's internal line
 * count and multisample count, so one build can be timed at both. Anything else changes nothing.
 */
export function measuredProfile<T extends { maxLines: number; samples: number }>(profile: T, query: URLSearchParams): T {
  const lines = Number(query.get("lines") ?? NaN);
  const samples = Number(query.get("samples") ?? NaN);
  const linesOk = Number.isInteger(lines) && lines >= 60 && lines <= 2160;
  const samplesOk = [0, 1, 2, 4].includes(samples);
  if (!linesOk && !samplesOk) return profile;
  return { ...profile, ...(linesOk ? { maxLines: lines } : {}), ...(samplesOk ? { samples } : {}) };
}

export interface PixelSize {
  /** Whole number of physical pixels per art pixel, on both axes. */
  scale: number;
  /** Internal render size. */
  width: number;
  height: number;
  /** Canvas size in CSS pixels. It may pass the viewport by less than one art pixel and is cropped. */
  cssWidth: number;
  cssHeight: number;
}

/** A fractional upscale would make some art pixels wider than others, so the scale is always whole. */
export function pixelSize(
  viewWidth: number, viewHeight: number, devicePixelRatio: number, maxLines: number = MAX_LINES,
): PixelSize {
  const ratio = devicePixelRatio > 0 ? devicePixelRatio : 1;
  const physicalWidth = Math.max(1, Math.round(viewWidth * ratio));
  const physicalHeight = Math.max(1, Math.round(viewHeight * ratio));
  let scale = Math.ceil(physicalHeight / maxLines);
  // The floor keeps its proportion to the top of the range when a quality level lowers that.
  if (scale > 1 && physicalHeight / scale < MIN_LINES * (maxLines / MAX_LINES)) scale -= 1;
  const width = Math.ceil(physicalWidth / scale);
  const height = Math.ceil(physicalHeight / scale);
  return { scale, width, height, cssWidth: (width * scale) / ratio, cssHeight: (height * scale) / ratio };
}

export type Rgb = [number, number, number];

/** Strengths are small on purpose: other layers' colours must stay recognisable. */
export const GRADE = {
  /** How far black is lifted toward the palette's deep shadow. */
  lift: 0.25,
  /** Cool cast in the shadows, from the top-of-sky colour. */
  shadowTint: 0.12,
  /** Cool cast in the highlights, from lit snow. */
  highlightTint: 0.15,
  contrast: 0.12,
  /** Pulls colours away from grey, so the violet dusk does not read muddy. */
  saturation: 0.02,
} as const;

function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export const luma = ([r, g, b]: Rgb): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** A colour's hue without its brightness, so a tint does not darken or brighten. */
function chroma(hex: string): Rgb {
  const rgb = hexToRgb(hex);
  const y = luma(rgb);
  return [rgb[0] - y, rgb[1] - y, rgb[2] - y];
}

const DEEP = hexToRgb(PALETTE.deepShadow);
const SHADOW = chroma(PALETTE.skyTop);
const HIGHLIGHT = chroma(PALETTE.snowLight);
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Grades one display (sRGB) colour with channels in 0..1. */
export function gradeColor(color: Rgb): Rgb {
  const y = luma(color);
  const shadow = (1 - y) ** 2 * GRADE.shadowTint;
  const highlight = y ** 2 * GRADE.highlightTint;
  const luma01 = y;
  const channel = (i: 0 | 1 | 2): number => {
    const v = color[i];
    // A gentle S-curve that leaves black, middle grey and white where they are.
    const curved = v + GRADE.contrast * (v * v * (3 - 2 * v) - v);
    const lifted = curved + DEEP[i] * GRADE.lift * (1 - curved);
    const toned = lifted + SHADOW[i] * shadow + HIGHLIGHT[i] * highlight;
    return clamp01(luma01 + (toned - luma01) * (1 + GRADE.saturation));
  };
  return [channel(0), channel(1), channel(2)];
}

/** Darkening in the far corners of the picture (0..1), applied after banding in the pixel pass. */
export const VIGNETTE = 0.14;

export const LUT_SIZE = 32;

/** The grade baked into an RGBA8 cube (red fastest), so the shader and the tests share one rule. */
export function gradeLut(size = LUT_SIZE): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(size ** 3 * 4);
  let offset = 0;
  for (let b = 0; b < size; b++) {
    for (let g = 0; g < size; g++) {
      for (let r = 0; r < size; r++) {
        const [x, y, z] = gradeColor([r / (size - 1), g / (size - 1), b / (size - 1)]);
        data.set([Math.round(x * 255), Math.round(y * 255), Math.round(z * 255), 255], offset);
        offset += 4;
      }
    }
  }
  return data;
}

/** Brightness steps in the limited palette. */
export const LEVELS = 48;
/**
 * How far the optional dither's thresholds spread around plain rounding. At 1, flat walls turn
 * into an obvious checkerboard; at half, only colours near the middle between two steps mix.
 */
export const DITHER_STRENGTH = 0.5;

/**
 * 4x4 Bayer thresholds around 0.5. They are indexed by art pixel and never change over time,
 * so a still view cannot flicker.
 */
export const BAYER: readonly number[] = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
  .map((v) => 0.5 + ((v + 0.5) / 16 - 0.5) * DITHER_STRENGTH);

/** Rounds a 0..1 brightness to a palette step. A threshold of 0.5 is plain rounding (dither off). */
export function quantize(value: number, threshold = 0.5, levels = LEVELS): number {
  return clamp01(Math.floor(value * (levels - 1) + threshold) / (levels - 1));
}

/**
 * Bands a colour by brightness only. Rounding red, green and blue separately turned
 * near-identical grey walls purple or teal, so the hue is carried over unchanged.
 */
export function bandColor(color: Rgb, threshold = 0.5): Rgb {
  const y = luma(color);
  const shift = quantize(y, threshold) - y;
  return [clamp01(color[0] + shift), clamp01(color[1] + shift), clamp01(color[2] + shift)];
}

export const STORAGE_KEY = "mcgill.pixelLook";

/** `?pixel=on|off` wins for one visit, then the saved choice; the look is on by default. */
export function pixelPreference(query: string | null, saved: string | null): boolean {
  if (query === "on" || query === "off") return query === "on";
  return saved !== "off";
}
