/** One line per hand-built landmark. */
import { arts } from "./arts.ts";
import { burnside } from "./burnside.ts";
import { gates } from "./gates.ts";
import { leacock } from "./leacock.ts";
import { libraries } from "./libraries.ts";
import type { Landmark } from "./landmark.ts";
import { museum } from "./museum.ts";
import { stairWalls } from "./stairs.ts";

export const LANDMARKS: readonly Landmark[] = [
  arts,
  gates,
  museum,
  libraries,
  leacock,
  burnside,
  // Last: its walls give way to anything already standing.
  ...stairWalls,
];
