/** Shared pieces for hand-built landmarks: arched openings, spires and walls round an outline. */
import { KIND } from "../facades/geometry.ts";
import { ccw, edgeWall, onWall, type At, type Kit, type P2, type Paint, type Wall, type WindowSpec } from "./kit.ts";

export const groundAt = (kit: Kit, wall: Wall, u: number): number => kit.ground(onWall(wall, u));

/** A window, unless the ground there would bury it. */
export function opening(kit: Kit, wall: Wall, u: number, y0: number, y1: number, width: number, spec: WindowSpec = {}): boolean {
  if (groundAt(kit, wall, u) > y0 - 0.2) return false;
  kit.window(wall, u, y0, y1, width, { surround: null, ...spec });
  return true;
}

/** Runs `draw` once for each side of a positively wound outline. */
export function eachWall(outline: readonly P2[], draw: (wall: Wall & { length: number }, index: number) => void): void {
  outline.forEach((a, i) => draw(edgeWall(a, outline[(i + 1) % outline.length]!), i));
}

const glassHead = (lit: boolean): Paint => lit
  ? { surface: "smooth", color: "#ffcf86", kind: KIND.lit, lit: 0.9 }
  : { surface: "smooth", color: "#232a3c", kind: KIND.bare };

/** A window with a round head in a ring of dressed stone. `spring` is where the arch starts. */
export function roundArch(
  kit: Kit, wall: Wall, u: number, y0: number, spring: number, width: number, trim: Paint, spec: WindowSpec = {},
): void {
  if (!opening(kit, wall, u, y0, spring, width, spec)) return;
  kit.halfDisc(wall, u, spring, width / 2 + 0.28, 0.1, trim);
  kit.halfDisc(wall, u, spring, width / 2, 0.15, glassHead((spec.lit ?? 0.5) > 0.5));
  kit.sill(wall, u - width / 2 - 0.2, u + width / 2 + 0.2, y0 - 0.18, y0, 0.26, trim);
}

/** A window with a pointed head under a gabled hood mould. */
export function pointedArch(
  kit: Kit, wall: Wall, u: number, y0: number, spring: number, width: number, trim: Paint, spec: WindowSpec = {},
): void {
  if (!opening(kit, wall, u, y0, spring, width, spec)) return;
  const half = width / 2;
  const head = (grow: number, out: number, paint: Paint): void => {
    const at = (du: number, y: number): At => {
      const [s, d] = onWall(wall, u + du, out);
      return [s, y, d];
    };
    kit.triangle([at(-half - grow, spring), at(half + grow, spring), at(0, spring + width * 0.85 + grow * 1.3)],
      [wall.out[0], 0, wall.out[1]], paint);
  };
  head(0.3, 0.1, trim);
  head(0, 0.15, glassHead((spec.lit ?? 0.5) > 0.5));
  kit.sill(wall, u - half - 0.2, u + half + 0.2, y0 - 0.18, y0, 0.26, trim);
}

/** A pyramid or cone over an outline, such as a tower roof. */
export function spire(kit: Kit, outline: readonly P2[], y: number, apex: number, paint: Paint): void {
  const ring = ccw(outline);
  const cs = ring.reduce((n, p) => n + p[0], 0) / ring.length;
  const cd = ring.reduce((n, p) => n + p[1], 0) / ring.length;
  eachWall(ring, (wall, i) => {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    kit.triangle([[a[0], y, a[1]], [b[0], y, b[1]], [cs, apex, cd]], [wall.out[0], 0.6, wall.out[1]], paint);
  });
}
