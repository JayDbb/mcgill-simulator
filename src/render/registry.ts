/** One line per visual layer, applied in order. */
import type { LayerFactory } from "./layer.ts";
import { duskLight } from "./layers/duskLight.ts";
import { sky } from "./layers/sky.ts";

export const LAYERS: readonly LayerFactory[] = [
  duskLight,
  sky,
];
