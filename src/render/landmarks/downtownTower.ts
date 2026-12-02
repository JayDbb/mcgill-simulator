/**
 * Shared builder for the downtown office towers south of campus (2020 University, 2001 University,
 * Place Mercantile): a stone podium on the pack outline, then stacked shaft tiers that step in
 * toward the outline's middle, each with a window/spandrel rhythm made of flat quads, and a plant
 * box on the roof. Each tower picks its own proportions, colours and rhythm in its own file.
 *
 * Tiers shrink by scaling the outline about its average point, which is only a plausible setback
 * (the real towers' crowns are not surveyed here); the footprint and height are the pack's.
 */
import { KIND } from "../facades/geometry.ts";
import { type P2, type Paint, type Wall } from "./kit.ts";
import type { Landmark } from "./landmark.ts";
import { groundAt, opening, eachWall } from "./stonework.ts";

export const bare = (color: string): Paint => ({ surface: "smooth", color, kind: KIND.bare });
export const DECK: Paint = { surface: "flat", color: "#6e7176" };

export interface TowerTier {
  /** Top of the tier, as a share of the roof height. */
  to: number;
  /** Outline scale about its middle (1 = the pack outline). */
  scale: number;
  wall: Paint;
  glass: Paint;
  /** Glass strip within each storey, metres above the storey floor. */
  strip: readonly [number, number];
  /** Vertical glass-coloured mullion lines every `spacing` metres. */
  mullion?: { paint: Paint; spacing: number };
  /** Stone piers standing proud of the glass every `spacing` metres. */
  pier?: { paint: Paint; spacing: number; width: number; depth: number };
}

export interface TowerSpec {
  name: string;
  id: string;
  roof: number;
  podium: number;
  podiumWall: Paint;
  podiumGlass: Paint;
  trim: Paint;
  storey: number;
  tiers: readonly TowerTier[];
  plant: { scale: number; height: number; paint: Paint };
}

type LongWall = Wall & { length: number };

const scaled = (outline: readonly P2[], k: number): P2[] => {
  const cs = outline.reduce((n, p) => n + p[0], 0) / outline.length;
  const cd = outline.reduce((n, p) => n + p[1], 0) / outline.length;
  return outline.map((p): P2 => [cs + (p[0] - cs) * k, cd + (p[1] - cd) * k]);
};

export function downtownTower(spec: TowerSpec): Landmark {
  return {
    name: spec.name,
    replaces: [spec.id],
    build(kit) {
      kit.frame(spec.name);
      const building = kit.world.buildings.find((b) => b.id === spec.id);
      if (!building) return;
      const outline = kit.outline(building);
      const centre = outline.reduce(
        (s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length] as const, [0, 0] as const,
      );
      kit.datum = kit.ground(centre);
      const { roof, podium } = spec;

      // Podium: stone base with a glazed street floor, door bays and a cornice.
      kit.mass(outline, podium, spec.podiumWall, DECK);
      eachWall(outline, (wall: LongWall) => {
        if (wall.length < 3) return;
        const low = Math.max(groundAt(kit, wall, 0), groundAt(kit, wall, wall.length)) + 0.5;
        if (podium - low > 3.2) {
          kit.panel(wall, 0.5, wall.length - 0.5, low, podium - 1.6, 0.1, spec.podiumGlass);
          // Stone piers between the glazing bays: flat quads, so the base reads as stone, not a dark sheet.
          // Door bays sit midway between piers (same count as the doors below).
          const bays = Math.max(1, Math.floor(wall.length / 14));
          for (let i = 0; i <= bays; i++) {
            const u = (i * wall.length) / bays;
            kit.panel(wall, Math.max(0, u - 0.7), Math.min(wall.length, u + 0.7), low, podium - 1.6, 0.14, spec.trim);
          }
        }
        if (wall.length > 14) {
          const doors = Math.max(1, Math.floor(wall.length / 14));
          for (let i = 0; i < doors; i++) {
            const u = ((i + 0.5) * wall.length) / doors;
            opening(kit, wall, u, 0.3, Math.min(4.2, podium - 2), 3, { lit: 0.8, frame: "#2e3238", surround: null, opening: "portal" });
          }
        }
        kit.slab(wall, 0, wall.length, podium - 0.7, podium + 0.1, 0.35, spec.trim);
      });

      let from = podium;
      for (const tier of spec.tiers) {
        const to = Math.round(roof * tier.to * 10) / 10;
        const poly = scaled(outline, tier.scale);
        kit.prism(poly, from, to, tier.wall, DECK, tier.wall);
        kit.solid(poly, from, to);
        eachWall(poly, (wall: LongWall) => {
          if (wall.length < 3) return;
          for (let y = from + 0.8; y + tier.strip[1] < to - 0.3; y += spec.storey) {
            kit.panel(wall, 0.3, wall.length - 0.3, y + tier.strip[0], y + tier.strip[1], 0.08, tier.glass);
          }
          const line = (u: number): number => Math.min(wall.length - 0.4, Math.max(0.4, u));
          if (tier.mullion && wall.length > 4) {
            const bays = Math.max(2, Math.round(wall.length / tier.mullion.spacing));
            for (let i = 1; i < bays; i++) {
              const u = (i * wall.length) / bays;
              kit.panel(wall, u - 0.07, u + 0.07, from + 0.8, to - 0.3, 0.12, tier.mullion.paint);
            }
          }
          if (tier.pier && wall.length > 5) {
            const { paint, spacing, width, depth } = tier.pier;
            const bays = Math.max(2, Math.round(wall.length / spacing));
            for (let i = 0; i <= bays; i++) {
              const u = line((i * wall.length) / bays);
              kit.slab(wall, u - width / 2, u + width / 2, from, to, depth, paint);
            }
          }
          kit.slab(wall, 0, wall.length, to - 0.6, to + 0.1, 0.3, spec.trim);
        });
        from = to;
      }

      const box = scaled(outline, spec.plant.scale);
      kit.prism(box, roof, roof + spec.plant.height, spec.plant.paint, DECK);
      kit.solid(box, roof, roof + spec.plant.height);
    },
  };
}
