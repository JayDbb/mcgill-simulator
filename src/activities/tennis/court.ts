/**
 * Tennis court geometry, in a court frame: x across the court, y up, z along it, with the net at
 * z = 0. Dimensions follow the ITF rules for a hard court (23.77 m x 10.97 m doubles, net 0.914 m
 * at the middle and 1.07 m at the posts), at full scale. No Three.js and no DOM.
 */

export const COURT = {
  /** Baseline to baseline. */
  length: 23.77,
  halfLength: 11.885,
  /** Doubles sidelines. */
  width: 10.97,
  halfWidth: 5.485,
  /** Singles sidelines: the lines that count in a one-on-one match. */
  singlesHalfWidth: 4.115,
  /** Service line, from the net. */
  serviceLine: 6.4,
  netCentreHeight: 0.914,
  netPostHeight: 1.07,
  /** The posts stand this far outside the doubles sideline. */
  postOffset: 0.914,
  lineWidth: 0.1,
  ball: { radius: 0.0335 },
} as const;

/** The fence stands this far inside the edge of the block, is this tall, and its gates this wide. */
export const FENCE_INSET = 0.3;
export const FENCE_HEIGHT = 3.6;
export const GATE_WIDTH = 2.4;

/** The net's height at x (a shallow sag between the posts). */
export function netHeightAt(x: number): number {
  const half = COURT.halfWidth + COURT.postOffset;
  const t = Math.min(1, Math.abs(x) / half);
  return COURT.netCentreHeight + (COURT.netPostHeight - COURT.netCentreHeight) * t * t;
}

/** Where the four courts stand in the world, from the OSM pitch way 30176609 (see docs/provenance). */
export interface BlockLayout {
  /** World position of the middle of the 2 x 2 block. */
  centre: { x: number; z: number };
  /** Unit world direction of the courts' length (the block's long edge). */
  along: { x: number; z: number };
  /** Unit world direction of the courts' width, 90 degrees clockwise on the map from `along`. */
  across: { x: number; z: number };
  /** Distance between court centres along the length and across the width. */
  pitchAlong: number;
  pitchAcross: number;
  /** The mapped pitch, half extents along the length and across. */
  halfAlong: number;
  halfAcross: number;
}

/** OSM way 30176609 corners in world metres (toLocal of the mapped lat/lon), as on the map. */
export const OSM_CORNERS: readonly (readonly [number, number])[] = [
  [-614.98, -830.52],
  [-639.1, -854.99],
  [-598.05, -895.15],
  [-573.93, -870.67],
];

export function blockLayout(corners: readonly (readonly [number, number])[] = OSM_CORNERS): BlockLayout {
  const [a, b, c, d] = corners as readonly [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]];
  const centre = { x: (a[0] + b[0] + c[0] + d[0]) / 4, z: (a[1] + b[1] + c[1] + d[1]) / 4 };
  const long = Math.hypot(c[0] - b[0], c[1] - b[1]);
  const short = Math.hypot(d[0] - c[0], d[1] - c[1]);
  const along = { x: (c[0] - b[0]) / long, z: (c[1] - b[1]) / long };
  return {
    centre,
    along,
    // 90 degrees clockwise on the map (+x east, +z south): (x, z) -> (-z, x).
    across: { x: -along.z, z: along.x },
    pitchAlong: long / 2,
    pitchAcross: short / 2,
    halfAlong: long / 2,
    halfAcross: short / 2,
  };
}

export interface CourtPlace {
  index: number;
  /** World position of the net's middle. */
  x: number;
  z: number;
}

/** The four courts' net centres: two along the length, two across. */
export function courtPlaces(layout: BlockLayout): CourtPlace[] {
  const places: CourtPlace[] = [];
  let index = 0;
  for (const i of [-0.5, 0.5]) {
    for (const j of [-0.5, 0.5]) {
      places.push({
        index: index++,
        x: layout.centre.x + layout.along.x * i * layout.pitchAlong + layout.across.x * j * layout.pitchAcross,
        z: layout.centre.z + layout.along.z * i * layout.pitchAlong + layout.across.z * j * layout.pitchAcross,
      });
    }
  }
  return places;
}

/**
 * Maps world positions to the court frame. The frame is turned half a revolution when needed so
 * the player always plays from the +z end toward the net.
 */
export interface CourtFrame {
  place: CourtPlace;
  /** World position to court frame (x across, z along). */
  toCourt(x: number, z: number): { x: number; z: number };
  toWorld(x: number, z: number): { x: number; z: number };
  /** A world direction (not a position) into the court frame, and back. */
  dirToCourt(x: number, z: number): { x: number; z: number };
  dirToWorld(x: number, z: number): { x: number; z: number };
}

export function courtFrame(layout: BlockLayout, place: CourtPlace, player: { x: number; z: number }): CourtFrame {
  const alongOf = (x: number, z: number) => x * layout.along.x + z * layout.along.z;
  const flip = alongOf(player.x - place.x, player.z - place.z) >= 0 ? 1 : -1;
  const dirToCourt = (x: number, z: number) => ({
    x: (x * layout.across.x + z * layout.across.z) * flip,
    z: alongOf(x, z) * flip,
  });
  const dirToWorld = (cx: number, cz: number) => {
    const a = cx * flip, l = cz * flip;
    return { x: a * layout.across.x + l * layout.along.x, z: a * layout.across.z + l * layout.along.z };
  };
  return {
    place,
    dirToCourt,
    dirToWorld,
    toCourt: (x, z) => dirToCourt(x - place.x, z - place.z),
    toWorld(cx, cz) {
      const d = dirToWorld(cx, cz);
      return { x: place.x + d.x, z: place.z + d.z };
    },
  };
}

/** Which court (if any) a world point stands on: inside the doubles lines plus run-off. */
export function courtAt(layout: BlockLayout, x: number, z: number, margin = 1): CourtPlace | null {
  for (const place of courtPlaces(layout)) {
    const dx = x - place.x, dz = z - place.z;
    const across = dx * layout.across.x + dz * layout.across.z;
    const along = dx * layout.along.x + dz * layout.along.z;
    if (Math.abs(across) <= COURT.halfWidth + margin && Math.abs(along) <= COURT.halfLength + margin) return place;
  }
  return null;
}
