/** Fixed review poses (ART-101.3). `?pose=<name>` holds the camera there for screenshots. */
import { toLocal } from "../core/coords.ts";

export interface Pose {
  /** Eye and target in local metres; heights are above the terrain at that spot. */
  eye: { x: number; z: number; height: number };
  target: { x: number; z: number; height: number };
}

const at = (lat: number, lon: number, height: number): Pose["eye"] => ({ ...toLocal({ lat, lon }), height });

export const POSES: Record<string, Pose> = {
  /** The signature vista: Lower Field toward the Arts Building. */
  vista: { eye: at(45.50392, -73.57602, 2.4), target: at(45.505233, -73.577635, 9) },
  /** Roddick Gates entrance from Sherbrooke, looking up the avenue. */
  gates: { eye: at(45.50362, -73.57443, 2.4), target: at(45.50405, -73.57530, 3) },
  /** A path between buildings below Leacock. */
  path: { eye: at(45.50412, -73.57702, 2.2), target: at(45.50462, -73.57762, 4) },
  /** Toward Mount Royal. */
  mountain: { eye: at(45.50405, -73.57605, 6), target: at(45.5070, -73.5835, 45) },
  /** Toward downtown. */
  downtown: { eye: at(45.50500, -73.57720, 12), target: at(45.50150, -73.57250, 14) },
};
