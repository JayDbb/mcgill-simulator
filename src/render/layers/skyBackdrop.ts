/**
 * Distant scenery around the playable terrain: Mount Royal with its lit cross, a downtown
 * skyline and a low apron that closes the gap under the horizon.
 *
 * ARTISTIC SILHOUETTE, NOT SURVEYED DATA. Every shape here is original procedural geometry.
 * The mountain's outline, height (exaggerated so it reads above the campus), distance and
 * the cross's position and size are chosen by eye from the general knowledge that Mount
 * Royal rises west and north-west of campus. No elevation model, map, photo or building
 * dataset is used. The towers are invented generic blocks: none depicts a real building,
 * and there are no logos or signs. Do not use any of it for measurement or navigation.
 *
 * Everything lies outside the terrain rectangle. A sight line from inside a rectangle
 * leaves it only once, so none of this can cover playable ground or buildings.
 *
 * Haze is baked into the vertex colours, so the whole backdrop is one unfogged draw call.
 */
import * as THREE from "three";
import { finish, type Steps } from "../../core/slice.ts";
import { PALETTE } from "../tokens.ts";
import { seeded, smooth, valueNoise } from "./skyNoise.ts";

export const BACKDROP_SEED = 5127;

export interface Rect {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

export interface BackdropInput {
  /** Extent of the terrain mesh. */
  rect: Rect;
  /** Terrain height at a point on the edge of `rect`. */
  edgeHeight(x: number, z: number): number;
}

export interface BackdropData {
  /** Non-indexed triangles. */
  positions: Float32Array<ArrayBuffer>;
  /** Linear RGB per vertex. */
  colors: Float32Array<ArrayBuffer>;
  /** Centre of the foot of the cross. */
  cross: { x: number; y: number; z: number };
}

type Point = readonly [number, number, number];

/** [compass bearing from the origin, crest height]. APRON marks the flat, mountain-free side. */
const APRON = -16;
const RIDGE: readonly (readonly [number, number])[] = [
  [0, 175], [18, 95], [40, 25], [55, APRON], [205, APRON], [228, 55], [244, 150],
  [262, 232], [278, 296], [290, 286], [302, 368], [310, 354], [320, 290],
  [331, 262], [345, 196], [360, 175],
];

export function ridgeHeight(bearing: number): number {
  const b = ((bearing % 360) + 360) % 360;
  for (let i = 1; i < RIDGE.length; i++) {
    const [to, high] = RIDGE[i]!;
    const [from, low] = RIDGE[i - 1]!;
    if (b <= to) return low + (high - low) * smooth((b - from) / (to - from));
  }
  return RIDGE[0]![1];
}

interface Spoke {
  /** Point on the terrain edge, and the outward direction from it. */
  x: number;
  z: number;
  nx: number;
  nz: number;
  foot: number;
  crest: number;
  reach: number;
  /** 0 on the flat apron, 1 on the full mountain. */
  mountain: number;
  /** Metres travelled around the loop, for noise lookups. */
  along: number;
}

const MOUNTAIN_REACH = 330;
const APRON_REACH = 240;

/** A closed loop of outward spokes around the terrain rectangle. */
function spokes({ rect, edgeHeight }: BackdropInput): Spoke[] {
  const { minX, minZ, maxX, maxZ } = rect;
  const sides = [
    { from: [minX, maxZ], to: [minX, minZ], normal: Math.PI },
    { from: [minX, minZ], to: [maxX, minZ], normal: 1.5 * Math.PI },
    { from: [maxX, minZ], to: [maxX, maxZ], normal: 2 * Math.PI },
    { from: [maxX, maxZ], to: [minX, maxZ], normal: 2.5 * Math.PI },
  ] as const;
  const out: Spoke[] = [];
  let along = 0;
  const add = (x: number, z: number, angle: number): void => {
    const nx = Math.cos(angle);
    const nz = Math.sin(angle);
    const bearing = (Math.atan2(x + nx * 300, -(z + nz * 300)) * 180) / Math.PI;
    const target = ridgeHeight(bearing);
    const mountain = smooth((target - APRON) / 120);
    const rough = (valueNoise(along / 90, 0, BACKDROP_SEED) - 0.5) * 22 +
      (valueNoise(along / 31, 0, BACKDROP_SEED + 1) - 0.5) * 9;
    out.push({
      x, z, nx, nz,
      foot: edgeHeight(x, z) - 1.5,
      crest: target + rough * mountain,
      reach: APRON_REACH + (MOUNTAIN_REACH - APRON_REACH) * mountain,
      mountain,
      along,
    });
  };
  for (const { from, to, normal } of sides) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const steps = Math.ceil(length / 8);
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      add(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, normal);
      along += length / steps;
    }
    // Fan around the corner to the next side's direction.
    for (let i = 0; i < 28; i++) {
      add(to[0], to[1], normal + (i / 28) * (Math.PI / 2));
      along += 14;
    }
  }
  out.push(out[0]!);
  return out;
}

const SLOPE_ROWS = 26;

/** The point a fraction `v` of the way from the terrain edge to the crest. */
function slopePoint(s: Spoke, v: number): Point {
  const rise = s.crest - s.foot;
  // A gentle start keeps the foot low beside the terrain, then the face steepens.
  const profile = 0.45 * v + 0.55 * smooth(v);
  const bumps = (valueNoise(s.along / 70, v * 7, BACKDROP_SEED + 2) - 0.5) * 30 *
    s.mountain * Math.sin(Math.PI * v);
  return [s.x + s.nx * s.reach * v, s.foot + rise * profile + bumps, s.z + s.nz * s.reach * v];
}

class Builder {
  readonly positions: number[] = [];
  readonly colors: number[] = [];

  triangle(a: Point, b: Point, c: Point, color: THREE.Color): void {
    this.positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let i = 0; i < 3; i++) this.colors.push(color.r, color.g, color.b);
  }

  quad(a: Point, b: Point, c: Point, d: Point, color: THREE.Color): void {
    this.triangle(a, b, c, color);
    this.triangle(a, c, d, color);
  }

  /** A quad whose bottom edge (a, b) and top edge (c, d) differ in colour. */
  fade(a: Point, b: Point, c: Point, d: Point, bottom: THREE.Color, top: THREE.Color): void {
    this.positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (const color of [bottom, bottom, top, bottom, top, top]) {
      this.colors.push(color.r, color.g, color.b);
    }
  }
}

const HAZE = new THREE.Color(PALETTE.skyHorizon);
const hazed = (hex: string, amount: number): THREE.Color =>
  new THREE.Color(hex).lerp(HAZE, Math.min(1, Math.max(0, amount)));

/** Air thins with height: the foot melts into the horizon and the crest stays dark. */
const mountainHaze = (y: number): number => 0.86 - 0.68 * smooth((y - 20) / 250);

export interface BackdropPalette {
  /** Three tones of forest. */
  forest: readonly [string, string, string];
  /** Two tones of the clearings: snow in winter, open slope otherwise. */
  clearing: readonly [string, string];
  apron: string;
}

/** Winter is the base; autumn and summer recolour the same shapes (FEAT-204.5). */
export const BACKDROP_PALETTES: Record<"winter" | "autumn" | "summer", BackdropPalette> = {
  winter: { forest: ["#202945", "#2a3452", "#354162"], clearing: ["#47567f", "#5c6f9b"], apron: "#4d5a80" },
  autumn: { forest: ["#35293a", "#6a3a32", "#8a5528"], clearing: ["#9a7030", "#554640"], apron: "#4f4850" },
  summer: { forest: ["#1b3134", "#243f39", "#2f4d3d"], clearing: ["#3d5a42", "#4b6848"], apron: "#415260" },
};

function* mountainAndApron(build: Builder, ring: Spoke[], palette: BackdropPalette): Steps<void> {
  const apron = hazed(palette.apron, 0.7);
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1]!;
    const b = ring[i]!;
    const onMountain = a.mountain + b.mountain > 0.02;
    const rows = onMountain ? SLOPE_ROWS : 3;
    for (let r = 0; r < rows; r++) {
      const v0 = r / rows;
      const v1 = (r + 1) / rows;
      const p0 = slopePoint(a, v0);
      const p1 = slopePoint(b, v0);
      const p2 = slopePoint(b, v1);
      const p3 = slopePoint(a, v1);
      if (!onMountain) {
        build.fade(p0, p1, p2, p3, apron.clone().lerp(HAZE, v0), apron.clone().lerp(HAZE, v1));
        continue;
      }
      for (const [x, y, z] of [[p0, p1, p2], [p0, p2, p3]] as const) {
        const cx = (x[0] + y[0] + z[0]) / 3;
        const cy = (x[1] + y[1] + z[1]) / 3;
        const cz = (x[2] + y[2] + z[2]) / 3;
        // Broad snowy clearings and rock ledges between bands of bare winter forest.
        const open = valueNoise(cx / 85, cy / 26, BACKDROP_SEED + 3) * 0.75 +
          valueNoise(cx / 23 + cz / 29, cy / 11, BACKDROP_SEED + 4) * 0.25;
        const tone = valueNoise(cx / 41 + cz / 37, cy / 19, BACKDROP_SEED + 5);
        const hex = open > 0.68 ? palette.clearing[tone > 0.55 ? 1 : 0] : palette.forest[Math.min(2, Math.floor(tone * 3))]!;
        build.triangle(x, y, z, hazed(hex, mountainHaze(cy)));
      }
    }
    // A short drop behind the crest closes the silhouette.
    const behind = (s: Spoke): Point => {
      const [x, y, z] = slopePoint(s, 1);
      return [x + s.nx * 40, y - 45 * s.mountain - 1, z + s.nz * 40];
    };
    const top = slopePoint(a, 1);
    build.quad(top, slopePoint(b, 1), behind(b), behind(a), hazed(palette.forest[0], mountainHaze(top[1])));
    if (i % 12 === 0) yield;
  }
}

/** Single-triangle conifers on the slopes, plus a denser row that roughens the crest. */
function* trees(build: Builder, ring: Spoke[], random: () => number, palette: BackdropPalette): Steps<void> {
  const forested = ring.map((_, i) => i).filter((i) => i > 0 && ring[i]!.mountain > 0.35);
  const plant = (v: number, scale: number, index: number): void => {
    const a = ring[index - 1]!;
    const b = ring[index]!;
    const t = random();
    const from = slopePoint(a, v);
    const to = slopePoint(b, v);
    const x = from[0] + (to[0] - from[0]) * t;
    const y = from[1] + (to[1] - from[1]) * t - 2;
    const z = from[2] + (to[2] - from[2]) * t;
    const half = (2.6 + random() * 2.2) * scale;
    const tall = (7 + random() * 7) * scale;
    // Stand each tree across the line of sight from campus.
    const tx = -b.nz * half;
    const tz = b.nx * half;
    build.triangle([x - tx, y, z - tz], [x + tx, y, z + tz], [x, y + tall, z],
      hazed(palette.forest[random() > 0.6 ? 1 : 0], mountainHaze(y) - 0.03));
  };
  for (let n = 0; n < 6200; n++) {
    plant(0.08 + random() * 0.9, 1, forested[Math.floor(random() * forested.length)]!);
    if (n % 400 === 399) yield;
  }
  for (const [n, index] of forested.entries()) {
    plant(1, 0.6 + 0.4 * ring[index]!.mountain, index);
    plant(0.975, 0.8, index);
    if (n % 400 === 399) yield;
  }
}

/** The cross stands near the summit seen north-west from campus. */
const CROSS_BEARING = 304;
export const CROSS_SIZE = { height: 46, width: 22, beam: 4.2 } as const;

function summitCross(build: Builder, ring: Spoke[]): BackdropData["cross"] {
  let best = ring[0]!;
  let bestGap = Infinity;
  for (const s of ring) {
    const [x, , z] = slopePoint(s, 1);
    const bearing = ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360;
    const gap = Math.abs(bearing - CROSS_BEARING);
    if (gap < bestGap) [best, bestGap] = [s, gap];
  }
  const [x, y, z] = slopePoint(best, 0.985);
  const base = y + 8;
  const length = Math.hypot(x, z);
  // `front` points back to campus and `side` runs across the view from there.
  const front = [-x / length, -z / length] as const;
  const side = [-front[1], front[0]] as const;
  const bar = (left: number, right: number, low: number, high: number, color: THREE.Color): void => {
    const at = (s: number, h: number, f: number): Point =>
      [x + side[0] * s + front[0] * f, base + h, z + side[1] * s + front[1] * f];
    const d = CROSS_SIZE.beam / 2;
    build.quad(at(left, low, d), at(right, low, d), at(right, high, d), at(left, high, d), color);
    build.quad(at(left, low, -d), at(right, low, -d), at(right, high, -d), at(left, high, -d), color);
    build.quad(at(left, low, -d), at(left, low, d), at(left, high, d), at(left, high, -d), color);
    build.quad(at(right, low, -d), at(right, low, d), at(right, high, d), at(right, high, -d), color);
    build.quad(at(left, high, -d), at(right, high, -d), at(right, high, d), at(left, high, d), color);
  };
  const { height, width, beam } = CROSS_SIZE;
  const lit = new THREE.Color("#fff1d2");
  const arm = height * 0.66;
  bar(-beam / 2, beam / 2, 0, height, lit);
  bar(-width / 2, -beam / 2, arm, arm + beam, lit);
  bar(beam / 2, width / 2, arm, arm + beam, lit);
  // A dim footing ties it to the trees.
  bar(-beam, beam, -14, 0, hazed("#6a6272", 0.2));
  return { x, y: base, z };
}

export interface Tower {
  /** Footprint centre and size. */
  x: number;
  z: number;
  width: number;
  depth: number;
  /** Roof height above the origin. */
  top: number;
  style: "flat" | "setback" | "pyramid" | "mast" | "slant" | "stepped" | "crown" | "needle" | "twin";
}

/** The tallest towers in the core are given one of these outlines each, so they can be told apart. */
const LANDMARK_STYLES = ["crown", "needle", "stepped", "twin", "crown", "stepped"] as const;

const TOWER_BASE = -35;

/** Invented towers south and east of the terrain, tallest towards the south-east. */
export function towers(rect: Rect, seed = BACKDROP_SEED): Tower[] {
  const random = seeded(seed + 11);
  const styles = ["flat", "flat", "setback", "setback", "pyramid", "mast", "slant"] as const;
  const out: Tower[] = [];
  const add = (x: number, z: number, scale: number): void => {
    const core = Math.exp(-(((x - 330) / 230) ** 2) - ((z - 540) / 230) ** 2);
    out.push({
      x, z,
      width: 22 + random() * 26,
      depth: 20 + random() * 20,
      top: (34 + random() * 66 + core * (55 + random() * 110)) * scale,
      style: styles[Math.floor(random() * styles.length)]!,
    });
  };
  // South of the terrain, in two staggered rows.
  for (let row = 0; row < 2; row++) {
    for (let x = rect.minX + 300 + row * 21; x < 590; x += 40) {
      add(x + (random() - 0.5) * 18, rect.maxZ + 95 + row * 125 + random() * 70, x < -200 ? 0.6 : 1);
    }
  }
  // East of the terrain, thinning towards the north.
  for (let z = -230; z < rect.maxZ + 80; z += 48) {
    add(rect.maxX + 100 + random() * 130, z + (random() - 0.5) * 20, 0.55 + 0.45 * smooth((z + 230) / 450));
  }
  // The tallest few, spread apart, become the recognisable ones. Generic shapes, not any real building.
  const tall = out.map((t, i) => [t.top, i] as const).sort((a, b) => b[0] - a[0]);
  const picked: Tower[] = [];
  for (const [, i] of tall) {
    const t = out[i]!;
    if (picked.length >= LANDMARK_STYLES.length) break;
    if (picked.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < 110)) continue;
    t.style = LANDMARK_STYLES[picked.length]!;
    picked.push(t);
  }
  return out;
}

/** Floors of windows lit across a facade: `plan[floor][bay]`. */
export function litPlan(floors: number, bays: number, random: () => number, share: number): boolean[][] {
  const core = Math.floor(random() * bays);
  const plan: boolean[][] = [];
  for (let f = 0; f < floors; f++) {
    const row = new Array<boolean>(bays).fill(false);
    const roll = random();
    if (roll < share * 0.3) {
      // A whole floor still at work.
      for (let b = 0; b < bays; b++) row[b] = random() < 0.92;
    } else if (roll < share * 1.2) {
      // One office or suite: a run of neighbouring bays.
      const length = Math.min(bays, 2 + Math.floor(random() * 3));
      const start = Math.floor(random() * (bays - length + 1));
      for (let b = start; b < start + length; b++) row[b] = true;
    }
    // A stairwell or lift lobby that stays lit up the building.
    if (bays >= 4 && random() < 0.5) row[core] = true;
    plan.push(row);
  }
  return plan;
}

/** Metres between floors, and across one bay of windows. */
const FLOOR = 4;
const BAY = 4;
const WINDOW_LIGHT = [PALETTE.warmLight, PALETTE.warmLight, "#ffb35c", "#ffe2ac", "#bcd4ff"] as const;
/** Windows sit this far in front of their wall: more than the depth buffer's error out there. */
export const WINDOW_STANDOFF = 1.8;

function* skyline(build: Builder, rect: Rect, random: () => number): Steps<void> {
  for (const tower of towers(rect)) {
    yield;
    const distance = Math.hypot(tower.x, tower.z);
    const haze = 0.36 + 0.3 * smooth((distance - 450) / 500) + (random() - 0.5) * 0.12;
    const wall = random() > 0.5 ? "#27304f" : "#303a5a";
    // North and west faces look at campus; the west one is shaded a little darker.
    const north = (h: number): THREE.Color => hazed(wall, haze + h);
    const west = (h: number): THREE.Color => hazed("#1f2742", haze + h);
    const litShare = 0.12 + random() * 0.22;
    const tint = WINDOW_LIGHT[Math.floor(random() * WINDOW_LIGHT.length)]!;

    const block = (width: number, depth: number, low: number, high: number, dx = 0): void => {
      const x0 = tower.x + dx - width / 2;
      const x1 = tower.x + dx + width / 2;
      const z0 = tower.z - depth / 2;
      const z1 = tower.z + depth / 2;
      const ground = low === TOWER_BASE;
      const mid = ground ? Math.min(high, 28) : low;
      const wallFace = (a: [number, number], b: [number, number], color: (h: number) => THREE.Color): void => {
        // The bottom of a tower dissolves into the horizon haze.
        if (ground) {
          build.fade([a[0], low, a[1]], [b[0], low, b[1]], [b[0], mid, b[1]], [a[0], mid, a[1]], HAZE, color(0.06));
        }
        build.fade([a[0], mid, a[1]], [b[0], mid, b[1]], [b[0], high, b[1]], [a[0], high, a[1]],
          color(ground ? 0.06 : 0.03), color(0));
      };
      wallFace([x0, z0], [x1, z0], north);
      wallFace([x0, z1], [x0, z0], west);
      wallFace([x1, z0], [x1, z1], west);
      wallFace([x1, z1], [x0, z1], north);
      build.quad([x0, high, z0], [x1, high, z0], [x1, high, z1], [x0, high, z1], north(0.05));

      // Windows in floors and bays on the two faces towards campus. A dim glass band marks each
      // floor, and only a few floors have lights on, in runs of neighbouring bays.
      const windows = (span: number, place: (offset: number, y: number) => Point): void => {
        const bays = Math.max(1, Math.floor((span - 2) / BAY));
        const margin = (span - bays * BAY) / 2;
        const floors: number[] = [];
        for (let y = Math.max(low + 4, 10); y + FLOOR < high; y += FLOOR) floors.push(y);
        const plan = litPlan(floors.length, bays, random, litShare);
        const glass = hazed("#1a2038", haze * 0.5);
        floors.forEach((y, f) => {
          const a = margin + 0.5, z = margin + bays * BAY - 0.5;
          build.quad(place(a, y), place(z, y), place(z, y + 2), place(a, y + 2), glass);
          for (let c = 0; c < bays; c++) {
            if (!plan[f]![c]) continue;
            const offset = margin + c * BAY + 0.6;
            const color = hazed(random() > 0.9 ? WINDOW_LIGHT[4] : tint, haze * 0.3 + random() * 0.1);
            build.quad(place(offset, y), place(offset + BAY - 1.2, y), place(offset + BAY - 1.2, y + 2), place(offset, y + 2), color);
          }
        });
      };
      windows(width, (o, y) => [x0 + o, y, z0 - WINDOW_STANDOFF]);
      windows(depth, (o, y) => [x0 - WINDOW_STANDOFF, y, z0 + o]);
    };

    const { width, depth, top, style, x, z } = tower;
    const shoulder = style === "setback" ? top * 0.72 : style === "twin" ? top * 0.78 : top;
    if (style === "stepped") {
      // Three tiers narrowing upward, like an old skyscraper.
      block(width, depth, TOWER_BASE, top * 0.58);
      block(width * 0.76, depth * 0.76, top * 0.58, top * 0.82);
      block(width * 0.5, depth * 0.5, top * 0.82, top);
    } else if (style === "needle") {
      // A slim slab that rises well above its neighbours.
      block(width * 0.55, depth * 0.55, TOWER_BASE, top * 1.2);
    } else if (style === "twin") {
      // One base, then two prongs with a sky gap between.
      block(width, depth, TOWER_BASE, shoulder);
      block(width * 0.36, depth, shoulder, top, -width * 0.32);
      block(width * 0.36, depth, shoulder, top, width * 0.32);
    } else block(width, depth, TOWER_BASE, shoulder);
    if (style === "setback") block(width * 0.62, depth * 0.62, shoulder, top);
    if (style === "crown") {
      // A lit pavilion and a pointed cap on the roof, with a glowing band under it.
      const pw = width * 0.66, pd = depth * 0.66;
      block(pw, pd, top, top + 9);
      const cap = hazed(PALETTE.warmLight, 0.22);
      const px = x - pw / 2, pz = pd / 2;
      build.quad([px, top + 4, z - pz - WINDOW_STANDOFF], [px + pw, top + 4, z - pz - WINDOW_STANDOFF],
        [px + pw, top + 7, z - pz - WINDOW_STANDOFF], [px, top + 7, z - pz - WINDOW_STANDOFF], cap);
      const apex: Point = [x, top + 9 + width * 0.6, z];
      const lx = x - pw / 2, rx = x + pw / 2, nz = z - pd / 2, fz = z + pd / 2;
      build.triangle([lx, top + 9, nz], [rx, top + 9, nz], apex, north(0));
      build.triangle([lx, top + 9, fz], [lx, top + 9, nz], apex, west(0));
      build.triangle([rx, top + 9, nz], [rx, top + 9, fz], apex, west(0));
      build.triangle([rx, top + 9, fz], [lx, top + 9, fz], apex, north(0));
    }
    const x0 = x - width / 2;
    const x1 = x + width / 2;
    const z0 = z - depth / 2;
    const z1 = z + depth / 2;
    if (style === "pyramid") {
      const apex: Point = [x, top + width * 0.45, z];
      build.triangle([x0, top, z0], [x1, top, z0], apex, north(0));
      build.triangle([x0, top, z1], [x0, top, z0], apex, west(0));
      build.triangle([x1, top, z0], [x1, top, z1], apex, west(0));
      build.triangle([x1, top, z1], [x0, top, z1], apex, north(0));
    } else if (style === "slant") {
      const peak = top + width * 0.35;
      build.triangle([x0, top, z0], [x1, top, z0], [x1, peak, z0], north(0));
      build.quad([x0, top, z0], [x1, peak, z0], [x1, peak, z1], [x0, top, z1], north(0.04));
      build.quad([x1, top, z0], [x1, peak, z0], [x1, peak, z1], [x1, top, z1], west(0));
      build.triangle([x0, top, z1], [x1, top, z1], [x1, peak, z1], north(0));
    } else if (style === "mast") {
      const tip = top + 24;
      build.quad([x - 1.4, top, z], [x + 1.4, top, z], [x + 0.7, tip, z], [x - 0.7, tip, z], north(0));
      build.quad([x, top, z - 1.4], [x, top, z + 1.4], [x, tip, z + 0.7], [x, tip, z - 0.7], west(0));
      // A red aviation light.
      const red = hazed(PALETTE.accent, 0.15);
      build.quad([x - 2, tip, z - 1], [x + 2, tip, z - 1], [x + 2, tip + 3.5, z - 1], [x - 2, tip + 3.5, z - 1], red);
      build.quad([x - 1, tip, z - 2], [x - 1, tip, z + 2], [x - 1, tip + 3.5, z + 2], [x - 1, tip + 3.5, z - 2], red);
    }
  }
}

export function backdrop(input: BackdropInput, palette: BackdropPalette = BACKDROP_PALETTES.winter): BackdropData {
  return finish(backdropSteps(input, palette));
}

/** The same build in turns of a few thousand triangles, for `sliced`: in one go it is 120-350 ms. */
export function* backdropSteps(input: BackdropInput, palette: BackdropPalette = BACKDROP_PALETTES.winter): Steps<BackdropData> {
  const build = new Builder();
  const random = seeded(BACKDROP_SEED);
  const ring = spokes(input);
  yield;
  yield* mountainAndApron(build, ring, palette);
  yield* trees(build, ring, random, palette);
  const cross = summitCross(build, ring);
  yield* skyline(build, input.rect, random);
  return {
    positions: new Float32Array(build.positions),
    colors: new Float32Array(build.colors),
    cross,
  };
}
