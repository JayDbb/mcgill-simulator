/**
 * Shared pieces for the Redpath Museum, Redpath Hall and Morrice Hall: ivy, banners, a palmette
 * acroterion and a Corinthian capital. All are flat quads or small prisms: no new draw calls and
 * nothing that blocks movement. Shapes are read by eye from reference photos, so sizes are estimates.
 */
import * as THREE from "three";
import { KIND } from "../facades/geometry.ts";
import { hashString, unit } from "../facades/hash.ts";
import { LEAF_KIND, leafPaint } from "../facades/season.ts";
import { ngon, onWall, type At, type Kit, type Paint, type Wall } from "./kit.ts";

/** Ivy follows the season (facades/season.ts); `roll` gives each clump its own autumn hue and winter fate. */
const IVY_DEEP = (roll: number): Paint => leafPaint("#44603a", LEAF_KIND.ivy, roll);
const IVY_LIGHT = (roll: number): Paint => leafPaint("#6d8a4a", LEAF_KIND.ivy, roll);

/**
 * A ragged mat of ivy on a wall: overlapping leaf clumps, dense at the foot and thinning
 * toward a broken upper edge. `out` is how far it stands off the wall (a few centimetres).
 */
export function ivy(kit: Kit, wall: Wall, u0: number, u1: number, y0: number, y1: number, key: string, out = 0.12): void {
  const seed = hashString(key);
  const area = (u1 - u0) * (y1 - y0);
  const count = Math.ceil(area * 2.2);
  const roll = (label: string, i: number): number => unit(seed, `${label} ${i}`);
  for (let i = 0; i < count; i++) {
    const u = u0 + 0.2 + roll("u", i) * (u1 - u0 - 0.4);
    const t = roll("y", i);
    // More clumps low down; the cover ends in a ragged line below y1.
    const y = y0 + (y1 - y0) * (1 - t * t) * (0.55 + 0.45 * roll("edge", Math.round(u * 3)));
    const w = 0.35 + roll("w", i) * 0.55;
    const h = 0.3 + roll("h", i) * 0.5;
    const paint = roll("tone", i) > 0.45 ? IVY_DEEP(roll("tint", i)) : IVY_LIGHT(roll("tint", i));
    const o = out + roll("o", i) * 0.08;
    const at = (du: number, dy: number): At => {
      const [s, d] = onWall(wall, u + du, o);
      return [s, y + dy, d];
    };
    kit.quad([at(-w / 2, -h / 2), at(w / 2, -h * 0.4), at(w * 0.35, h / 2), at(-w * 0.4, h * 0.45)],
      [wall.out[0], 0, wall.out[1]], paint);
  }
}

/** A hanging banner: a cloth panel with a dark rod on top and a pale lettering strip down one side. */
export function banner(kit: Kit, wall: Wall, u: number, y0: number, y1: number, width: number, out: number, cloth: Paint): void {
  const half = width / 2;
  const pale: Paint = { surface: "smooth", color: "#f4e9ee", kind: KIND.bare };
  const dark: Paint = { surface: "smooth", color: "#2a2428", kind: KIND.bare };
  kit.panel(wall, u - half, u + half, y0, y1, out, cloth);
  kit.panel(wall, u - half - 0.05, u + half + 0.05, y1, y1 + 0.12, out + 0.02, dark);
  // A column of small blocks stands for the lettering; the real text is left out.
  for (let y = y0 + 0.9; y < y1 - 0.9; y += 0.42) {
    kit.panel(wall, u - half * 0.18, u + half * 0.3, y, y + 0.28, out + 0.015, pale);
  }
}

/** A palmette acroterion: a fan of leaves on a small plinth, standing on a wall plane. */
export function palmette(kit: Kit, wall: Wall, u: number, y: number, size: number, out: number, paint: Paint): void {
  const at = (du: number, dy: number): At => {
    const [s, d] = onWall(wall, u + du, out);
    return [s, y + dy, d];
  };
  const facing: At = [wall.out[0], 0, wall.out[1]];
  kit.quad([at(-size * 0.5, 0), at(size * 0.5, 0), at(size * 0.36, size * 0.3), at(-size * 0.36, size * 0.3)], facing, paint);
  const leaves = 7;
  for (let i = 0; i < leaves; i++) {
    const a = Math.PI * (0.12 + (0.76 * i) / (leaves - 1));
    const reach = size * (i % 2 ? 0.95 : 1.15);
    const tip = [Math.cos(a) * reach * 0.62, size * 0.3 + Math.sin(a) * reach] as const;
    kit.triangle([at(-0.1 * size, size * 0.3), at(0.1 * size, size * 0.3), at(tip[0], tip[1])], facing, paint);
  }
}

/** A scrolled corner acroterion, drawn as a stepped volute on a wall plane. */
export function scroll(kit: Kit, wall: Wall, u: number, y: number, size: number, out: number, paint: Paint, side: -1 | 1): void {
  kit.panel(wall, u - size * 0.5, u + size * 0.5, y, y + size * 0.35, out, paint);
  kit.disc(wall, u + side * size * 0.2, y + size * 0.62, size * 0.36, out, paint, 8);
  kit.panel(wall, u - side * size * 0.45 - size * 0.12, u - side * size * 0.45 + size * 0.12, y + size * 0.3, y + size * 0.8, out, paint);
}

/**
 * A Corinthian capital over a round shaft whose top is at `y`: a flared bell, a ring of leaf
 * points and four corner volutes under the abacus. Add it to the plain column of the kit.
 */
export function corinthian(kit: Kit, s: number, d: number, radius: number, y: number, paint: Paint, dark: Paint): void {
  const sides = 8;
  const low = ngon(s, d, radius, sides);
  const high = ngon(s, d, radius * 1.55, sides);
  const base = y - 0.95;
  const top = y - 0.12;
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    const angle = ((i + 0.5) / sides) * Math.PI * 2;
    kit.quad([[low[i]![0], base, low[i]![1]], [low[j]![0], base, low[j]![1]],
      [high[j]![0], top, high[j]![1]], [high[i]![0], top, high[i]![1]]],
    [Math.cos(angle), 0.25, Math.sin(angle)], i % 2 ? paint : dark);
    // The leaf tip curls out under the abacus.
    const mid: At = [(high[i]![0] + high[j]![0]) / 2 * 1.06 - s * 0.06, top - 0.32, (high[i]![1] + high[j]![1]) / 2 * 1.06 - d * 0.06];
    kit.triangle([[high[i]![0], top - 0.55, high[i]![1]], [high[j]![0], top - 0.55, high[j]![1]], mid],
      [Math.cos(angle), 0.1, Math.sin(angle)], paint);
  }
}

/**
 * A cheap round-headed window: one pane with a half-disc head and a stone ring over it (about a
 * quarter of the triangles of `roundArch`), for walls with many of them. No sill, no surround.
 */
export function arch(kit: Kit, wall: Wall, u: number, y0: number, spring: number, width: number, trim: Paint, lit: number, frame?: string): void {
  if (kit.ground(onWall(wall, u)) > y0 - 0.2) return;
  kit.window(wall, u, y0, spring, width, { lit, surround: null, ...(frame ? { frame } : {}) });
  kit.halfDisc(wall, u, spring, width / 2 + 0.22, 0.09, trim, 5);
  kit.halfDisc(wall, u, spring, width / 2, 0.14, lit > 0.5
    ? { surface: "smooth", color: "#ffcf86", kind: KIND.lit, lit: 0.9 }
    : { surface: "smooth", color: "#232a3c", kind: KIND.bare }, 5);
}

/** A tint of a hex colour, for paints that differ only in value. */
export const shade = (hex: string, factor: number): string =>
  `#${new THREE.Color(hex).multiplyScalar(factor).getHexString()}`;
