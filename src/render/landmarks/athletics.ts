/**
 * Forbes Field as one landmark range. It is a level surface with a fence, not a building, and
 * nothing in the pack stands for it, so it replaces no footprint. The tennis courts beside it are
 * the separate `tennisCourts` landmark, which shares its numbers with the tennis game; the swarm's
 * earlier court model (`tennis.ts`) was dropped so the courts are not drawn twice.
 */
import { buildForbesField } from "./forbes.ts";
import type { Landmark } from "./landmark.ts";

export const athletics: Landmark = {
  name: "athletics-fields",
  replaces: [],
  needs: ["way/28994378"],
  build(kit) {
    buildForbesField(kit);
  },
};
