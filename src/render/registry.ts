/** One line per visual layer, applied in order. */
import type { LayerFactory } from "./layer.ts";
import { duskLight } from "./layers/duskLight.ts";
import { facades } from "./layers/facades.ts";
import { ground } from "./layers/ground.ts";
import { sky } from "./layers/sky.ts";

export const LAYERS: readonly LayerFactory[] = [
  duskLight,
  sky,
  facades,
  ground,
];
