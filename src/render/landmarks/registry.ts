/** One line per hand-built landmark. */
import { arts } from "./arts.ts";
import { gates } from "./gates.ts";
import { leacock } from "./leacock.ts";
import { libraries } from "./libraries.ts";
import type { Landmark } from "./landmark.ts";
import { museum } from "./museum.ts";

export const LANDMARKS: readonly Landmark[] = [
  arts,
  gates,
  museum,
  libraries,
  leacock,
];
