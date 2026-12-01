/**
 * Where the rider and the bicycle meet, in the bike's own frame (forward is -z, origin on the
 * ground at the middle of the wheelbase). The drawn bike and the rider's pose both read these,
 * so the boots reach the pedals and the mitts reach the grips. Pure: no Three.js.
 */

/** The crank axle, and the pedals at the ends of the crank arms. */
export const CRANK = { y: 0.34, z: 0.06, length: 0.15 } as const;
/** A pedal's middle, across the bike, and its thickness. */
export const PEDAL = { x: 0.15, thickness: 0.035, width: 0.13, depth: 0.09 } as const;
/** The handlebars and front wheel turn about an upright line this far forward of the middle. */
export const STEER_Z = -0.5;
/** How far the drawn handlebars turn at full steering, in radians. */
export const STEER_TURN = 0.45;
/** The middle of each grip at rest, and its radius. A resting mitt sits on top. */
export const GRIP = { x: 0.3, y: 1.01, z: -0.33, radius: 0.03 } as const;
/** How the figure sits on the saddle: raised, and moved back from the middle of the bike. */
export const BIKE_SEAT = { seat: 0.1, back: 0.17 } as const;

/** A pedal's middle: `side` is -1 for the left. `phase` is the crank angle, 0 with the right pedal forward. */
export function pedalAt(side: -1 | 1, phase: number): { x: number; y: number; z: number } {
  return {
    x: side * PEDAL.x,
    y: CRANK.y - side * CRANK.length * Math.sin(phase),
    z: CRANK.z - side * CRANK.length * Math.cos(phase),
  };
}

/** A grip's middle once the bars are turned: `steer` is -1..1, positive to the right. */
export function gripAt(side: -1 | 1, steer: number): { x: number; y: number; z: number } {
  const angle = -steer * STEER_TURN;
  const x = side * GRIP.x;
  const z = GRIP.z - STEER_Z;
  return {
    x: x * Math.cos(angle) + z * Math.sin(angle),
    y: GRIP.y,
    z: -x * Math.sin(angle) + z * Math.cos(angle) + STEER_Z,
  };
}

/**
 * The sled's deck, in the sled's own frame (facing -z, origin on the snow), and how the figure
 * sits on it: its seat on the deck's top, moved back so the boots stop short of the upturned nose.
 */
export const SLED_FIT = { deck: 0.235, back: 0.3, /** Where the boots' ankles are, in front of the seat. */ ankleAhead: 0.58 } as const;
