/** One line per hand-built landmark. */
import { arts } from "./arts.ts";
import { burnside } from "./burnside.ts";
import { currie } from "./currie.ts";
import { douglas } from "./douglas.ts";
import { gates } from "./gates.ts";
import { james } from "./james.ts";
import { leacock } from "./leacock.ts";
import { libraries } from "./libraries.ts";
import { macdonald } from "./macdonald.ts";
import { mcintyre } from "./mcintyre.ts";
import { molson } from "./molson.ts";
import { morrice } from "./morrice.ts";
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
  james,
  morrice,
  strathcona,
  mcintyre,
  molson,
  currie,
  douglas,
  // Last: its walls give way to anything already standing.
  ...stairWalls,
];
