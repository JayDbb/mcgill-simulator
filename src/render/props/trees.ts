/** Winter tree archetypes: bare maple and elm, snow-laden spruce. Origin at the foot of the trunk. */
import type * as THREE from "three";
import { PALETTE } from "../tokens.ts";
import { Kit, seeded, type Point } from "./kit.ts";
import type { TreeKind } from "./schema.ts";

const BARK = { maple: "#7a6462", elm: "#6d5d5c", spruce: "#4a3c36" } as const;
const NEEDLE = "#1f3b38";
const NEEDLE_UNDER = "#172b2b";
const SNOW = PALETTE.snowLight;
const BRANCH_SNOW = PALETTE.snowLight;

/** "far" keeps the silhouette with a fraction of the triangles. */
export type TreeDetail = "near" | "far";

interface Grow {
  kit: Kit;
  random: () => number;
  color: string;
  thicken: number;
}

/** A point `length` away at compass angle `azimuth` and `lift` radians above horizontal. */
function reach(from: Point, azimuth: number, lift: number, length: number): Point {
  const flat = Math.cos(lift) * length;
  return [from[0] + Math.cos(azimuth) * flat, from[1] + Math.sin(lift) * length, from[2] + Math.sin(azimuth) * flat];
}

const along = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function twig({ kit, color, thicken }: Grow, from: Point, to: Point, radius: number, sides = 3): void {
  kit.limb(from, to, radius * thicken, radius * thicken * 0.45, sides, color, radius > 0.03 ? BRANCH_SNOW : undefined);
}

/** Round, dense crown: limbs fan out from a short trunk and fork twice. */
function maple(grow: Grow, near: boolean): void {
  const { kit, random, color } = grow;
  const fork: Point = [0, 2.5, 0];
  kit.limb([0, -0.3, 0], fork, 0.25, 0.17, near ? 6 : 4, color);
  const top: Point = [(random() - 0.5) * 0.6, 5.8, (random() - 0.5) * 0.6];
  twig(grow, fork, top, 0.15, near ? 5 : 3);
  const limbs = near ? 6 : 5;
  for (let i = 0; i < limbs; i++) {
    const azimuth = (i / limbs) * Math.PI * 2 + random() * 0.7;
    const base = along(fork, top, (i % 3) * 0.28);
    const end = reach(base, azimuth, 0.55 + random() * 0.45, 2.6 + random() * 0.9);
    twig(grow, base, end, 0.1);
    const forks = near ? 3 : 2;
    for (let j = 0; j < forks; j++) {
      const mid = along(base, end, 0.45 + j * (0.55 / forks) + random() * 0.1);
      const tip = reach(mid, azimuth + (j - 1) * 0.9 + random() * 0.4, 0.35 + random() * 0.8, 1.3 + random() * 0.8);
      twig(grow, mid, tip, 0.05);
      if (!near) continue;
      for (let k = 0; k < 3; k++) {
        const start = along(mid, tip, 0.35 + k * 0.3);
        twig(grow, start, reach(start, azimuth + (k - 1) * 1.3 + random(), 0.1 + random() * 1.1, 0.6 + random() * 0.5), 0.022);
      }
    }
  }
  for (let j = 0; j < (near ? 5 : 2); j++) {
    const start = along(fork, top, 0.7 + random() * 0.3);
    twig(grow, start, reach(start, random() * Math.PI * 2, 0.8 + random() * 0.5, 1.2 + random()), 0.035);
  }
}

/** The elm's vase shape: steep limbs that arch outward, with hanging twig ends. */
function elm(grow: Grow, near: boolean): void {
  const { kit, random, color } = grow;
  const fork: Point = [0, 3.2, 0];
  kit.limb([0, -0.3, 0], fork, 0.33, 0.24, near ? 6 : 4, color);
  const limbs = near ? 5 : 4;
  for (let i = 0; i < limbs; i++) {
    const azimuth = (i / limbs) * Math.PI * 2 + random() * 0.8;
    const a = reach(fork, azimuth, 1.22 + random() * 0.15, 3.4 + random());
    const b = reach(a, azimuth + (random() - 0.5) * 0.4, 0.85, 2.6 + random());
    const c = reach(b, azimuth, 0.15, 2 + random() * 0.8);
    twig(grow, fork, a, 0.15, near ? 5 : 3);
    twig(grow, a, b, 0.095);
    twig(grow, b, c, 0.05);
    const sprays = near ? 7 : 2;
    for (let j = 0; j < sprays; j++) {
      const start = j % 2 ? along(a, b, random()) : along(b, c, random());
      const out = reach(start, azimuth + (random() - 0.5) * 2.6, 0.5 * random(), 0.9 + random() * 0.8);
      twig(grow, start, out, 0.035);
      if (near) twig(grow, out, reach(out, azimuth + (random() - 0.5) * 2, -0.7 - random() * 0.5, 0.6 + random() * 0.6), 0.018);
    }
  }
}

/** Stacked ragged cones: dark needles below, snow on the upper part of each tier. */
function spruce({ kit, random, color }: Grow, near: boolean): void {
  kit.limb([0, -0.3, 0], [0, 1.4, 0], 0.2, 0.16, near ? 6 : 4, color);
  const tiers = near ? 6 : 3;
  const sides = near ? 9 : 5;
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers;
    const y = 0.9 + f * 6.2;
    const radius = 2.15 * (1 - f * 0.78);
    const apex: Point = [0, y + (near ? 1.75 : 2.8) * (1 - f * 0.3), 0];
    const turn = random() * Math.PI;
    const rim = Array.from({ length: sides }, (_, i): Point => {
      const angle = turn + (i / sides) * Math.PI * 2;
      const r = radius * (i % 2 ? 0.82 : 1) * (0.92 + random() * 0.16);
      return [Math.cos(angle) * r, y + (i % 2 ? 0.22 : 0) + random() * 0.1, Math.sin(angle) * r];
    });
    const snowLine = rim.map((p, i) => along(p, apex, i % 2 ? 0.26 : 0.46));
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      kit.quad(rim[i]!, snowLine[i]!, snowLine[j]!, rim[j]!, NEEDLE);
      kit.triangle(snowLine[i]!, apex, snowLine[j]!, SNOW);
      kit.triangle([0, y + 0.35, 0], rim[i]!, rim[j]!, NEEDLE_UNDER);
    }
  }
}

export function treeGeometry(kind: TreeKind, seed: number, detail: TreeDetail): THREE.BufferGeometry {
  const kit = new Kit();
  const grow: Grow = { kit, random: seeded(seed), color: BARK[kind], thicken: detail === "far" ? 1.5 : 1 };
  ({ maple, elm, spruce })[kind](grow, detail === "near");
  return kit.geometry();
}

/** Trunk radius used for collision, before the instance's size scale. */
export const TRUNK_RADIUS: Record<TreeKind, number> = { maple: 0.25, elm: 0.33, spruce: 0.45 };
