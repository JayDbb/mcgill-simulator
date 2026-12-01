import type { Kit } from "./kit.ts";

export interface Landmark {
  name: string;
  /** Buildings in the pack that this model stands in for: it is built only when all exist. */
  replaces: readonly string[];
  build(kit: Kit): void;
}
