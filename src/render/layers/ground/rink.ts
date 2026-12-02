/**
 * The winter outdoor skating rink on the Lower Field (reference photograph: a boarded rectangular
 * rink with a clean ice sheet and a cleared path looping round it). It is painted into the terrain's
 * lawn mask, not built: the shader shows it only while snow covers the ground (snowCover is 1), so it
 * adds no mesh, no draw call and no collision. The boards are a thin painted line (white kickboard, pale rail), not boxes; floodlight posts are left out (they would need a mesh that cannot follow the season): the
 * landmark mesh cannot follow the season.
 *
 * APPROXIMATE: the pack carries no rink. The place is chosen on the flat part of the lawn (OSM
 * way/19912775, terrain within about 0.2 m over the rink) west of the Redpath Museum approach, and
 * the size and turn are read by eye from the photograph.
 */

/** Rink centre in world metres, long side `LENGTH`, turned `TURN` radians from +x. Approximate. */
export const RINK = { x: -84, z: -42, length: 36, width: 18, turn: -0.35 } as const;

/**
 * The ice, the kickboard line and the rail are drawn by the terrain shader from RINK (the mask is
 * antialiased and its edge values collided with the old codes, giving stray red dashes); the mask
 * only carries the cleared loop, at the trodden level.
 */
const CLEARED_GREEN = 255;
/** Lawn red kept under the rink, so the summer and dusting looks are untouched. */
const LAWN_RED = 255;

type Pt = readonly [number, number];

/** Corners of the rink rectangle grown by `grow` metres, in world metres. */
export function rinkCorners(grow = 0): Pt[] {
  const [c, s] = [Math.cos(RINK.turn), Math.sin(RINK.turn)];
  const [hl, hw] = [RINK.length / 2 + grow, RINK.width / 2 + grow];
  return ([[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]] as const).map(([u, v]) => [RINK.x + u * c - v * s, RINK.z + u * s + v * c] as const);
}

/** Paints the swept loop into the mask, at the trodden level, round the boards. */
export function paintRink(ctx: CanvasRenderingContext2D, minX: number, minZ: number, texel: number): void {
  ctx.globalCompositeOperation = "source-over";
  ctx.lineJoin = "round";
  ctx.beginPath();
  rinkCorners(4.4).forEach(([x, z], i) => {
    const [px, py] = [(x - minX) / texel, (z - minZ) / texel];
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = `rgb(${LAWN_RED},${CLEARED_GREEN},0)`;
  ctx.lineWidth = 4 / texel;
  ctx.stroke();
}
