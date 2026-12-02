/**
 * A pointed-arch entrance door for the hand-built entrance bays (Duff Medical, the Administrative Pavilion). Unlike
 * `pointedArch` it does not give up on sloping ground: the sill sits on the highest ground under the doorway, so a
 * porch on a slope still shows its door.
 */
import { KIND } from "../facades/geometry.ts";
import { onWall, type At, type Kit, type Paint, type Wall } from "./kit.ts";

const HEAD: Paint = { surface: "smooth", color: "#232a3c", kind: KIND.bare };

export function portalDoor(kit: Kit, wall: Wall, u: number, width: number, height: number, trim: Paint, frame: string): void {
  const half = width / 2;
  const y0 = Math.max(...[-half, 0, half].map((du) => kit.ground(onWall(wall, u + du)))) + 0.05;
  const spring = y0 + height;
  kit.window(wall, u, y0, spring, width, { lit: 0.75, frame, surround: null });
  const head = (grow: number, out: number, paint: Paint): void => {
    const at = (du: number, y: number): At => {
      const [s, d] = onWall(wall, u + du, out);
      return [s, y, d];
    };
    kit.triangle([at(-half - grow, spring), at(half + grow, spring), at(0, spring + width * 0.85 + grow * 1.3)], [wall.out[0], 0, wall.out[1]], paint);
  };
  head(0.3, 0.1, trim);
  head(0, 0.15, HEAD);
  kit.panel(wall, u - half - 0.3, u - half, y0, spring, 0.1, trim);
  kit.panel(wall, u + half, u + half + 0.3, y0, spring, 0.1, trim);
}
