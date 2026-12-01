/** The ground that hand-built landmark models take up, so that no prop is drawn through them. */
import { buildLandmarks } from "../../../src/render/landmarks/build.ts";
import type { WorldData } from "../../../src/world/types.ts";
import { createSite, type Site } from "./rules.ts";

export function createLandmarkSite(world: WorldData): Site {
  const outlines = buildLandmarks(world).solids.map((solid, i) =>
    ({ id: `landmark/${i}`, rings: solid.rings, height: 0, heightSource: "default" as const, solid: true }));
  return createSite(outlines, []);
}
