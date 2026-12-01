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
  sunColor: "#aab8f0",
  sunIntensity: 0.9,
  sunDirection: [-0.6, 0.55, 0.5],
  fogNear: 120,
  fogFar: 800,
} as const;
