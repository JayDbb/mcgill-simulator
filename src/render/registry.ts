/** One line per visual layer, applied in order. */
import { snowRollTrail } from "../winterfun/rollTrailLayer.ts";
import { snowAngels } from "../emotes/imprintLayer.ts";
import type { AsyncLayerFactory, LayerFactory } from "./layer.ts";
import { barriers } from "./layers/barriers.ts";
import { bikeTracks } from "./layers/bikeTracks.ts";
import { duskLight } from "./layers/duskLight.ts";
import { facades } from "./layers/facades.ts";
import { footprints } from "./layers/footprints.ts";
import { grass } from "./layers/grass.ts";
import { ground } from "./layers/ground.ts";
import { mcgillFlag } from "./layers/mcgillFlag.ts";
import { pixel } from "./layers/pixel.ts";
import { props } from "./layers/props.ts";
import { rain } from "./layers/rain.ts";
import { roofSnow } from "./layers/roofSnow.ts";
import { sky } from "./layers/sky.ts";
import { snowbanks } from "./layers/snowbanks.ts";
import { snowfall } from "./layers/snowfall.ts";
import { sportsSnow } from "./layers/sportsSnow.ts";
import { viewmodel } from "./viewmodel/viewmodel.ts";
import { water } from "./layers/water.ts";

export const LAYERS: readonly (LayerFactory | AsyncLayerFactory)[] = [
  duskLight,
  sky,
  facades,
  ground,
  snowbanks,
  // After the building shapes, so snow caps sit on the final roofs.
  roofSnow,
  // The stadium's flat track and line decals sit under the roof snow's minimum height: cover them in winter.
  sportsSnow,
  // Mapped walls, fences and railings, with their snow; collision is built from the same pieces.
  barriers,
  props,
  // The one McGill flag the owner allowed, on the Arts Building's pole (src/render/mcgillFlag.ts).
  mcgillFlag,
  water,
  grass,
  snowfall,
  rain,
  footprints,
  bikeTracks,
  snowAngels,
  snowRollTrail,
  // The first-person hand: drawn over the world by the pixel pass (it has an `overlay`, not a `render`).
  viewmodel,
  // Takes over drawing, so it comes after everything it has to draw.
  pixel,
];

/**
 * Built before the title scene first draws: the lights and sky, the final shapes of the ground and
 * buildings, and the pass that draws the frame. Every other layer is added afterwards, one at a time.
 */
export const FIRST_LAYERS: ReadonlySet<LayerFactory | AsyncLayerFactory> = new Set([duskLight, sky, facades, ground, pixel]);
