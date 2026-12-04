/** Pure rules for the snow fight health feedback: bar colour, tier, low-health threshold and the damage warning. */

/** At or under this share of full health the bar is red, pulses and says "Low health". */
export const LOW_HEALTH = 0.35;
/** At or under this share (and above low) the bar is amber. */
export const MID_HEALTH = 0.6;

export type HealthTier = "ok" | "mid" | "low";

export function healthTier(fraction: number): HealthTier {
  return fraction <= LOW_HEALTH ? "low" : fraction <= MID_HEALTH ? "mid" : "ok";
}

// Stops from full health down: green, yellow, orange, red (red from LOW_HEALTH down).
const STOPS: ReadonlyArray<readonly [number, readonly [number, number, number]]> = [
  [1, [63, 174, 140]],
  [0.75, [214, 200, 64]],
  [MID_HEALTH, [236, 160, 52]],
  [LOW_HEALTH, [226, 52, 44]],
];

/** The bar colour for a health fraction (0..1) as `rgb(r, g, b)`: green, yellow, orange, then red at low health. */
export function healthColor(fraction: number): string {
  const f = Math.max(0, Math.min(1, fraction));
  if (f <= STOPS[STOPS.length - 1]![0]) return rgbOf(STOPS[STOPS.length - 1]![1]);
  for (let i = 0; i < STOPS.length - 1; i++) {
    const [hi, a] = STOPS[i]!;
    const [lo, b] = STOPS[i + 1]!;
    if (f <= hi && f >= lo) {
      const k = (hi - f) / (hi - lo);
      return rgbOf([0, 1, 2].map((c) => a[c]! + (b[c]! - a[c]!) * k) as [number, number, number]);
    }
  }
  return rgbOf(STOPS[0]![1]);
}

function rgbOf(c: readonly [number, number, number]): string {
  return `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;
}

/** Tracks health between frames; `update` returns the HP just lost (0 when none). Gains and the first reading lose nothing. */
export function createDamageWatch(): { update(hp: number, active: boolean): number } {
  let last: number | null = null;
  return {
    update(hp, active) {
      if (!active) {
        last = null;
        return 0;
      }
      const lost = last !== null && hp < last ? last - hp : 0;
      last = hp;
      return lost;
    },
  };
}
