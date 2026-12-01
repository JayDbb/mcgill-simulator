/** FEAT-102.7: mapped fences stop vaulting, ledge grabs and bikes, and never trap a player standing where one is mapped. */
import { beforeAll, describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createBike, stepBike } from "../src/player/bike.ts";
import { createPlayer, PLAYER, stepPlayer, type PlayerAbilities, type PlayerState } from "../src/player/controller.ts";
import { barrierPieces, isMasonry, type BarrierPiece } from "../src/world/barriers.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { loadRealWorld } from "./helpers.ts";
import { gameCampus } from "./robustness.ts";

const FUN: PlayerAbilities = { doubleJump: true, chargeJump: true, ledgeGrab: true, roll: true };

interface Sample { piece: BarrierPiece; mx: number; mz: number; nx: number; nz: number }

/** Mid-run pieces that stand clear of every other piece, so a crossing is the piece's doing alone. */
function isolated(pieces: readonly BarrierPiece[], bounds: WorldData["bounds"], solid: (x: number, z: number) => boolean, want: (p: BarrierPiece) => boolean): Sample[] {
  const runs = new Map<string, BarrierPiece[]>();
  for (const piece of pieces) runs.set(piece.id, [...(runs.get(piece.id) ?? []), piece]);
  const found: Sample[] = [];
  for (const run of runs.values()) {
    for (let i = 3; i < run.length - 3; i += 7) {
      const piece = run[i]!;
      if (!want(piece)) continue;
      const mx = (piece.ax + piece.bx) / 2;
      const mz = (piece.az + piece.bz) / 2;
      const length = Math.hypot(piece.bx - piece.ax, piece.bz - piece.az);
      const nx = -(piece.bz - piece.az) / length;
      const nz = (piece.bx - piece.ax) / length;
      // The player cannot leave the world bounds, and the run-up needs room.
      if (mx < bounds.minX + 30 || mx > bounds.maxX - 30 || mz < bounds.minZ + 30 || mz > bounds.maxZ - 30) continue;
      const clear = pieces.every((other) => other.id === piece.id || Math.hypot((other.ax + other.bx) / 2 - mx, (other.az + other.bz) / 2 - mz) > 10);
      const open = [-8, -4, 4, 8].every((d) => !solid(mx + nx * d, mz + nz * d));
      if (clear && open) found.push({ piece, mx, mz, nx, nz });
    }
  }
  return found;
}

describe("fences and railings on the real campus", () => {
  let world: WorldData;
  let collision: FootprintCollision;
  let samples: Sample[];
  beforeAll(async () => {
    world = await loadRealWorld();
    collision = new FootprintCollision(world, gameCampus(world).overrides);
    const pieces = barrierPieces(world);
    const solid = (x: number, z: number): boolean => collision.solidAt(x, collision.terrainHeight(x, z) + 0.5, z);
    samples = isolated(pieces, world.bounds, (x, z) => solid(x, z), (p) => !isMasonry(p.kind));
  });

  it("has enough open fence and railing stretches to sample", () => {
    expect(samples.length).toBeGreaterThan(15);
  });

  // A fence is crossed only over its top: by a jump that clears it, or by the walking vault, which lifts the
  // player by PLAYER.climbHeight (a low railing on rising ground). Never through it, and never a ledge grab.
  for (const [name, abilities] of [["a sprinting jump", {}], ["double jumps, charge jumps and ledge grabs", FUN]] as const) it(`are crossed by ${name} only over the top, from either side`, () => {
    const through: string[] = [];
    for (const { piece, mx, mz, nx, nz } of samples) {
      for (const side of [1, -1]) {
        let state: PlayerState = createPlayer(collision, mx + nx * side * 5, mz + nz * side * 5);
        const yaw = Math.atan2(-nx * side, nz * side);
        const alongNormal = (s: PlayerState): number => ((s.position.x - mx) * nx + (s.position.z - mz) * nz) * side;
        for (let i = 0; i < 240; i++) {
          // Jump again whenever on the ground, and once more in the air: the most that vaulting can do.
          const jump = state.mode === "ground" || (state.mode === "air" && i % 20 === 0);
          const before = state;
          state = stepPlayer(state, { forward: 1, right: 0, sprint: true, jump, cameraYaw: yaw }, collision, world.bounds, FIXED_DT, abilities);
          // The piece is 2 m long: only crossings near its middle count, not a walk round its end.
          if (alongNormal(before) > 0 && alongNormal(state) <= 0 && Math.abs((state.position.x - mx) * nz - (state.position.z - mz) * nx) < 0.8) {
            const over = before.position.y >= piece.top - 0.05 || before.position.y + PLAYER.climbHeight + 0.15 >= piece.top;
            if (!over) through.push(`${piece.id}/${piece.kind} from ${side} at ${mx.toFixed(1)},${mz.toFixed(1)}: feet ${(before.position.y - piece.base).toFixed(2)} of ${(piece.top - piece.base).toFixed(2)} m, ${before.mode}`);
          }
        }
      }
    }
    expect(through).toEqual([]);
  }, 120_000);

  it("are crossed by a bike pedalled at them, with hops, only in the air over the top", () => {
    const through: string[] = [];
    for (const { piece, mx, mz, nx, nz } of samples) {
      for (const side of [1, -1]) {
        let bike = createBike(collision, mx + nx * side * 8, mz + nz * side * 8, Math.atan2(-nx * side, nz * side));
        const alongNormal = (b: typeof bike): number => ((b.position.x - mx) * nx + (b.position.z - mz) * nz) * side;
        // Whether the bike was above the top while at the fence: a drop from there lands on either side.
        let above = false;
        for (let i = 0; i < 360; i++) {
          const before = bike;
          bike = stepBike(bike, { drive: 1, steer: 0, hop: i % 30 === 0, sprint: true }, collision, world.bounds, FIXED_DT);
          if (Math.abs(alongNormal(bike)) < 1.5 && bike.position.y >= piece.top - 0.05) above = true;
          if (alongNormal(before) > 0 && alongNormal(bike) <= 0 && Math.abs((bike.position.x - mx) * nz - (bike.position.z - mz) * nx) < 0.8 &&
            !above) {
            through.push(`${piece.id}/${piece.kind} from ${side} at ${mx.toFixed(1)},${mz.toFixed(1)}: wheels ${(before.position.y - piece.base).toFixed(2)} of ${(piece.top - piece.base).toFixed(2)} m`);
          }
        }
      }
    }
    expect(through).toEqual([]);
  }, 120_000);

  it("lets a player who stands inside any mapped barrier walk out of it", () => {
    const stuck: string[] = [];
    let tried = 0;
    for (const piece of barrierPieces(world)) {
      const mx = (piece.ax + piece.bx) / 2;
      const mz = (piece.az + piece.bz) / 2;
      // Beyond the bounds the player cannot go at all.
      if (mx < world.bounds.minX + 2 || mx > world.bounds.maxX - 2 || mz < world.bounds.minZ + 2 || mz > world.bounds.maxZ - 2) continue;
      if ((tried++) % 2) continue;
      // Try the sixteen compass headings: one of them has to get clear within a few seconds.
      let escaped = false;
      for (let k = 0; k < 16 && !escaped; k++) {
        const yaw = (k / 16) * Math.PI * 2;
        let state: PlayerState = createPlayer(collision, mx, mz);
        for (let i = 0; i < 60; i++) {
          state = stepPlayer(state, { forward: 1, right: 0, sprint: false, jump: false, cameraYaw: yaw }, collision, world.bounds, FIXED_DT);
        }
        escaped = Math.hypot(state.position.x - mx, state.position.z - mz) > 1;
      }
      if (!escaped) stuck.push(`${piece.id}/${piece.kind} at ${mx.toFixed(1)},${mz.toFixed(1)}`);
    }
    // Retaining walls that back onto a building leave no gap to be pushed into: the wall must still let the player out.
    expect(stuck).toEqual([]);
  }, 300_000);
});
