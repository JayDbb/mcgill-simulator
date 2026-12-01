/** Applies the dusk lighting preset once when the look stack is created. */
import type { LayerFactory } from "../layer.ts";
import { applyLighting } from "../lighting.ts";

export const duskLight: LayerFactory = ({ scene, renderer }) => {
  applyLighting(scene, renderer, "dusk");
  return {};
};
