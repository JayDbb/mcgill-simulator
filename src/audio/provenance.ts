/** ART-112.4: provenance for every ambient clip (procedural originals). */
export interface AudioProvenance {
  id: string;
  title: string;
  source: "original-procedural";
  license: "CC0-1.0-equivalent-original";
  notes: string;
}

export const AUDIO_PROVENANCE: readonly AudioProvenance[] = [
  {
    id: "footstep-snow",
    title: "Soft snow footstep",
    source: "original-procedural",
    license: "CC0-1.0-equivalent-original",
    notes: "Generated at runtime with filtered noise; no external sample.",
  },
  {
    id: "footstep-pavement",
    title: "Pavement footstep",
    source: "original-procedural",
    license: "CC0-1.0-equivalent-original",
    notes: "Generated at runtime with short noise click; no external sample.",
  },
  {
    id: "footstep-stairs",
    title: "Stair footstep",
    source: "original-procedural",
    license: "CC0-1.0-equivalent-original",
    notes: "Generated at runtime with brighter noise burst; no external sample.",
  },
  {
    id: "wind-bed",
    title: "Winter wind bed",
    source: "original-procedural",
    license: "CC0-1.0-equivalent-original",
    notes: "Looping filtered noise oscillator bed; original procedural.",
  },
  {
    id: "city-bed",
    title: "Distant city bed",
    source: "original-procedural",
    license: "CC0-1.0-equivalent-original",
    notes: "Low-passed noise with slow amplitude drift; original procedural.",
  },
] as const;
