/** "Heure bleue" palette and light. See docs/art-direction.md. */
export const PALETTE = {
  skyTop: "#1b2446",
  skyHorizon: "#6f7fb5",
  snowShade: "#8fa3c8",
  snowLight: "#dfe6f2",
  limestone: "#8d8a86",
  brick: "#7d4a42",
  verdigris: "#6fa38c",
  warmLight: "#ffc774",
  accent: "#c8102e",
  deepShadow: "#141826",
} as const;

export const LIGHT = {
  hemisphereSky: "#9fb2e6",
  hemisphereGround: "#4a4f66",
  hemisphereIntensity: 1.5,
  sunColor: "#e4bccb",
  sunIntensity: 1.0,
  /** Lamp light pools fade over these distances (m). Scene fog is `HAZE` in layers/sky.ts. */
  lampFadeNear: 120,
  lampFadeFar: 800,
} as const;
