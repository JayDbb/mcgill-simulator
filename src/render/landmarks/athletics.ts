/**
 * The upper athletics fields as one landmark range: Forbes Field and the tennis courts. They are
 * level surfaces with a fence, not buildings, and nothing in the pack stands for them, so they
 * replace no footprint. The tennis courts are built last because the range's datum is the last
 * frame's.
 */
import { buildForbesField } from "./forbes.ts";
import type { Landmark } from "./landmark.ts";
import { buildTennisCourts } from "./tennis.ts";

export const athletics: Landmark = {
  name: "athletics-fields",
  replaces: [],
  needs: ["way/28994378"],
  build(kit) {
    buildForbesField(kit);
    buildTennisCourts(kit);
  },
};
