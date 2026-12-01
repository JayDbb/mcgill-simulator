/** One line per visual layer, applied in order. */
import type { LayerFactory } from "./layer.ts";
import { duskLight } from "./layers/duskLight.ts";
import { facades } from "./layers/facades.ts";
import { footprints } from "./layers/footprints.ts";
import { ground } from "./layers/ground.ts";
import { pixel } from "./layers/pixel.ts";
import { props } from "./layers/props.ts";
import { roofSnow } from "./layers/roofSnow.ts";
import { sky } from "./layers/sky.ts";
import { snowbanks } from "./layers/snowbanks.ts";
import { snowfall } from "./layers/snowfall.ts";

export const LAYERS: readonly LayerFactory[] = [
  duskLight,
  sky,
  facades,
  ground,
  snowbanks,
  // After the building shapes, so snow caps sit on the final roofs.
  roofSnow,
  props,
  snowfall,
  footprints,
  // Takes over drawing, so it comes after everything it has to draw.
  pixel,
];
