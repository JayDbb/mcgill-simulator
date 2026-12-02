/**
 * Tree archetypes: maple, elm, oak and a conifer ("spruce"). Winter is bare broadleaves and a
 * snow-laden spruce; summer and autumn put leaf clumps on the same skeletons (FEAT-204.4, .5).
 * Every shape comes from its seed alone. Origin at the foot of the trunk.
 */
import { Color } from "three";
import type * as THREE from "three";
import type { Season } from "../../ui/hud.ts";
import { PALETTE } from "../tokens.ts";
import { Kit, seeded, type Point } from "./kit.ts";
import type { TreeKind } from "./schema.ts";

const BARK = { maple: "#7a6462", elm: "#6d5d5c", spruce: "#4a3c36", oak: "#665348" } as const;
const NEEDLE = "#1f3b38";
const NEEDLE_UNDER = "#172b2b";
/** The upper part of each tier without snow. */
const NEEDLE_TIP = "#2b4c42";
const SNOW = PALETTE.snowLight;
const BRANCH_SNOW = PALETTE.snowLight;

/** "far" keeps the silhouette with a fraction of the triangles. */
export type TreeDetail = "near" | "far";

interface Grow {
  kit: Kit;
  random: () => number;
  color: string;
  thicken: number;
  /** What lies on upward faces of the branches; nothing outside winter. */
  snow: string | undefined;
  /** Ends of the thinner branches, where leaves go. */
  tips: Point[];
}

/** A point `length` away at compass angle `azimuth` and `lift` radians above horizontal. */
function reach(from: Point, azimuth: number, lift: number, length: number): Point {
  const flat = Math.cos(lift) * length;
  return [from[0] + Math.cos(azimuth) * flat, from[1] + Math.sin(lift) * length, from[2] + Math.sin(azimuth) * flat];
}

const along = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function twig({ kit, color, thicken, snow, tips }: Grow, from: Point, to: Point, radius: number, sides = 3): void {
  kit.limb(from, to, radius * thicken, radius * thicken * 0.45, sides, color, radius > 0.03 ? snow : undefined);
  if (radius <= 0.11) tips.push(to);
}

/** Round, dense crown: limbs fan out from a short trunk and fork twice. */
function maple(grow: Grow, near: boolean): void {
  const { kit, random, color } = grow;
  const fork: Point = [0, 4.2, 0];
  kit.limb([0, -0.3, 0], fork, 0.17, 0.11, near ? 6 : 4, color);
  const top: Point = [(random() - 0.5) * 0.6, 7.6, (random() - 0.5) * 0.6];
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
  const fork: Point = [0, 4.3, 0];
  kit.limb([0, -0.3, 0], fork, 0.22, 0.15, near ? 6 : 4, color);
  const limbs = near ? 5 : 4;
  for (let i = 0; i < limbs; i++) {
    const azimuth = (i / limbs) * Math.PI * 2 + random() * 0.8;
    const a = reach(fork, azimuth, 1.1 + random() * 0.15, 3.2 + random());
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

/** The oak: a short stout trunk and a few heavy, crooked limbs that spread wider than they climb. */
function oak(grow: Grow, near: boolean): void {
  const { kit, random, color } = grow;
  const fork: Point = [0, 4.2, 0];
  kit.limb([0, -0.3, 0], fork, 0.27, 0.18, near ? 7 : 4, color);
  const limbs = near ? 5 : 4;
  for (let i = 0; i < limbs; i++) {
    const azimuth = (i / limbs) * Math.PI * 2 + random() * 0.6;
    const elbow = reach(fork, azimuth, 0.35 + random() * 0.35, 1.8 + random() * 0.6);
    const knee = reach(elbow, azimuth + (random() - 0.5) * 1.2, 0.75 + random() * 0.4, 1.4 + random() * 0.6);
    const end = reach(knee, azimuth + (random() - 0.5) * 1.4, 0.2 + random() * 0.5, 1.1 + random() * 0.6);
    twig(grow, fork, elbow, 0.17, near ? 5 : 3);
    twig(grow, elbow, knee, 0.12);
    twig(grow, knee, end, 0.07);
    const spurs = near ? 5 : 1;
    for (let j = 0; j < spurs; j++) {
      const start = j % 2 ? along(elbow, knee, random()) : along(knee, end, random());
      const tip = reach(start, azimuth + (random() - 0.5) * 3, random() * 1.1 - 0.1, 0.8 + random() * 0.8);
      twig(grow, start, tip, 0.04);
      if (near) twig(grow, tip, reach(tip, azimuth + (random() - 0.5) * 2.4, random() - 0.2, 0.4 + random() * 0.5), 0.022);
    }
  }
  const crown: Point = [(random() - 0.5) * 0.5, 7.0, (random() - 0.5) * 0.5];
  twig(grow, fork, crown, 0.16, near ? 5 : 3);
  for (let j = 0; j < (near ? 5 : 2); j++) {
    twig(grow, crown, reach(crown, (j / 5) * Math.PI * 2 + random(), 0.2 + random() * 0.9, 0.9 + random() * 0.9), 0.045);
  }
}

type Broadleaf = Exclude<TreeKind, "spruce">;

/** Three leaf tones per tree, darkest first. Autumn: red maple, gold elm, russet oak. */
export const LEAVES: Record<"summer" | "autumn", Record<Broadleaf, readonly [string, string, string]>> = {
  summer: {
    maple: ["#3b6136", "#4a753b", "#5a8643"],
    elm: ["#486a35", "#587c3b", "#6a8d43"],
    oak: ["#2f4f33", "#3b5f37", "#496e3b"],
  },
  autumn: {
    maple: ["#9c2f26", "#bf482a", "#d56f2c"],
    elm: ["#a87c2c", "#c29734", "#d4ae45"],
    oak: ["#6d3c27", "#87502b", "#9d6a31"],
  },
};

/** How many leaf clumps, and their radius in metres. Far trees use fewer and larger ones. */
const FOLIAGE: Record<TreeDetail, Record<Broadleaf, { count: number; radius: number }>> = {
  near: { maple: { count: 32, radius: 0.78 }, elm: { count: 30, radius: 0.8 }, oak: { count: 24, radius: 0.95 } },
  far: { maple: { count: 4, radius: 2.1 }, elm: { count: 4, radius: 2.05 }, oak: { count: 4, radius: 2.2 } },
};

/**
 * Lowest leaf of a street tree before the instance's size scale (0.8 at the smallest, so 3 m or
 * more in the world): a standing eye (1.7 m) and a third-person camera (about 3 m) pass under it.
 */
export const CROWN_BASE = 4.1;
/** Metres above the crown base over which the crown widens to its full radius. */
const CROWN_FLARE = 2.6;

/**
 * A soft dome: a flat, narrow base, one wide shoulder ring, a smaller upper ring and the apex.
 * Five sides near, four far; the rim is irregular so a crown reads as a lumpy mass, not a gem.
 */
function clump(
  kit: Kit, random: () => number, [x, y, z]: Point, radius: number, color: string, sides: number, aspect = 1,
): void {
  const floor = Math.max(y - radius * 0.3, CROWN_BASE);
  // The crown is narrow where it leaves the branches and fills out above.
  const r = radius * (0.55 + 0.45 * Math.min(1, (floor - CROWN_BASE) / CROWN_FLARE));
  const turn = random() * Math.PI;
  const ring = (lift: number, scale: number): Point[] => Array.from({ length: sides }, (_, i): Point => {
    const angle = turn + (i / sides) * Math.PI * 2;
    const d = r * scale * (0.82 + random() * 0.36);
    return [x + Math.cos(angle) * d, floor + r * lift * aspect + (random() - 0.5) * r * 0.12, z + Math.sin(angle) * d];
  });
  const shoulder = ring(0.05, 1);
  // Each clump leans: its upper layer slides sideways and one flank of the shoulder sits higher, so the
  // layers do not stack as concentric discs. Lifts only (never below the crown base), same triangles.
  const lean = random() * Math.PI * 2, slide = r * (0.12 + random() * 0.2), tilt = r * (0.08 + random() * 0.14) * aspect;
  const [sx, sz] = [Math.cos(lean) * slide, Math.sin(lean) * slide];
  const tilted = shoulder.map(([px, py, pz]): Point => [px, py + tilt * (1 + Math.cos(Math.atan2(pz - z, px - x) - lean)) * 0.5, pz]);
  const upper = ring(0.7, 0.62).map(([px, py, pz]): Point => [px + sx, py + tilt * 0.6, pz + sz]);
  const apex: Point = [x + sx * 1.3, floor + r * (0.98 + random() * 0.14) * aspect + tilt * 0.8, z + sz * 1.3];
  const under = `#${new Color(color).multiplyScalar(1.5).getHexString()}`;
  const lit = `#${new Color(color).multiplyScalar(1.12).getHexString()}`;
  const centre: Point = [x, floor - r * 0.08, z];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    kit.quad(tilted[i]!, upper[i]!, upper[j]!, tilted[j]!, color);
    kit.triangle(upper[i]!, apex, upper[j]!, lit);
    // The flat base gets little light, so it is painted paler to stay leaf-like.
    kit.triangle(tilted[j]!, centre, tilted[i]!, under);
  }
}

/** Leaf clumps spread evenly over the branch ends. Their own seed leaves the skeleton alone. */
function foliage(grow: Grow, kind: Broadleaf, season: "summer" | "autumn", detail: TreeDetail, seed: number): void {
  const random = seeded(seed * 31 + (season === "autumn" ? 7 : 3));
  const { count, radius } = FOLIAGE[detail][kind];
  const stride = Math.max(1, grow.tips.length / count);
  // Crowns differ in proportion tree to tree: tall and narrow to low and broad.
  const aspect = 0.78 + random() * 0.6;
  for (let i = 0; i < Math.min(count, grow.tips.length); i++) {
    const tip = grow.tips[Math.floor(i * stride)]!;
    clump(grow.kit, random, tip, radius, LEAVES[season][kind][Math.floor(random() * 3)]!, detail === "near" ? 5 : 4, aspect);
  }
}

/** Stacked ragged cones: dark needles below, snow on the upper part of each tier in winter. */
function spruce({ kit, random, color, snow }: Grow, near: boolean): void {
  kit.limb([0, -0.3, 0], [0, 3.6, 0], 0.2, 0.14, near ? 6 : 4, color);
  const tiers = near ? 6 : 3;
  const sides = near ? 8 : 4;
  for (let t = 0; t < tiers; t++) {
    const f = t / tiers;
    const y = 3.2 + f * 5.6;
    const radius = 1.85 * (1 - f * 0.8);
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
      kit.triangle(snowLine[i]!, apex, snowLine[j]!, snow ? SNOW : NEEDLE_TIP);
      kit.triangle([0, y + 0.35, 0], rim[i]!, rim[j]!, NEEDLE_UNDER);
    }
  }
}

export function treeGeometry(
  kind: TreeKind, seed: number, detail: TreeDetail, season: Season = "winter",
): THREE.BufferGeometry {
  const kit = new Kit();
  const leafed = season !== "winter" && kind !== "spruce";
  const grow: Grow = {
    kit, random: seeded(seed), color: BARK[kind], thicken: detail === "far" ? 1.5 : 1,
    snow: season === "winter" ? BRANCH_SNOW : undefined, tips: [],
  };
  // Far leafed trees need only the heavy limbs: the clumps hide the rest.
  ({ maple, elm, spruce, oak })[kind](grow, detail === "near");
  if (leafed) foliage(grow, kind, season, detail, seed);
  return kit.geometry();
}

/** Trunk radius used for collision, before the instance's size scale. */
export const TRUNK_RADIUS: Record<TreeKind, number> = { maple: 0.25, elm: 0.33, spruce: 0.45, oak: 0.38 };
