/** One line per hand-built landmark. */
import { arts } from "./arts.ts";
import { burnside } from "./burnside.ts";
import { gates } from "./gates.ts";
import { harrington } from "./harrington.ts";
import { james } from "./james.ts";
import { leacock } from "./leacock.ts";
import { libraries } from "./libraries.ts";
import { macdonald } from "./macdonald.ts";
import { mcintyre } from "./mcintyre.ts";
import { morrice } from "./morrice.ts";
import { music } from "./music.ts";
import { schulich } from "./schulich.ts";
import { strathcona } from "./strathcona.ts";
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
  schulich,
  macdonald,
  harrington,
  james,
  morrice,
  strathcona,
  music,
  mcintyre,
  // Last: its walls give way to anything already standing.
  ...stairWalls,
];
