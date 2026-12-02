/** TEST-504.1: seeded walking, sprinting, jumping and climbing at every solid building on the real pack. */
import { beforeAll, describe, expect, it } from "vitest";
import { FIXED_DT } from "../src/core/fixedStep.ts";
import { createPlayer, PLAYER, stepPlayer } from "../src/player/controller.ts";
import { FootprintCollision } from "../src/world/collision.ts";
import type { WorldData } from "../src/world/types.ts";
import { box, flatWorld, loadRealWorld } from "./helpers.ts";
import { gameCampus, approaches, attack, bestEscape, FULL, random, settle, solidProbe, type SolidProbe } from "./robustness.ts";

const PER_BUILDING = FULL ? 24 : 2;
const STEPS = FULL ? 480 : 240;
/** Metres a player must be able to get from wherever a burst ends. */
const ESCAPE = 3;
/** A start and end that both stay within this distance share a closed pocket between footprints. */
const POCKET = 6;

let world: WorldData;
let collision: FootprintCollision;
let probe: SolidProbe;
beforeAll(async () => {
  const pack = await loadRealWorld();
  // Landmarks stand in for their footprints, as in the game.
  const campus = gameCampus(pack);
  world = campus.drawn;
  collision = new FootprintCollision(pack, campus.overrides);
  probe = solidProbe(world, campus.tops);
});

describe("TEST-504.1 fuzz at every solid building", () => {
  it("does not let the world boundary push the player into a footprint that crosses it", () => {
    // The slanted wall pushes outward past x = 100, and clamping back used to move the player into it.
    const wedge = { ...box("across", 0, 0, 0, 0), rings: [Float32Array.of(90, -10, 110, -10, 90, 10)] };
    const edge = flatWorld([wedge]);
    const walls = new FootprintCollision(edge);
    let state = createPlayer(walls, 99.5, 6);
    for (let i = 0; i < 300; i++) {
      // North, and a little west, into the wall right where it meets the boundary.
      state = stepPlayer(state, { forward: 1, right: 0, sprint: true, jump: false, cameraYaw: -0.2 }, walls, edge.bounds, FIXED_DT);
      expect(solidProbe(edge).wallDistance(state.position.x, state.position.z)).toBeGreaterThan(PLAYER.radius - 0.02);
    }
  });

  it("never enters a solid, sinks below the terrain or gets stuck", () => {
    const failures: string[] = [];
    const uncovered: string[] = [];
    const enclosed: string[] = [];
    let runs = 0;
    const solids = world.buildings.filter((b) => b.solid);
    solids.forEach((building, index) => {
      const next = random(index + 1);
      const starts = approaches(world, collision, probe, building, PER_BUILDING, next);
      if (starts.length === 0) uncovered.push(building.id);
      starts.forEach((start, run) => {
        runs++;
        const { end, failure } = attack(start, next, collision, world, probe, STEPS);
        const label = `${building.id} run ${run}`;
        if (failure) {
          failures.push(`${label}: ${failure}`);
          return;
        }
        const rest = settle(end, collision, world);
        const escape = bestEscape(rest, collision, world, ESCAPE);
        if (rest.mode !== "ground" || escape < ESCAPE) {
          // A pocket closed in on all sides can only be started in, never walked into.
          if (bestEscape(createPlayer(collision, start.x, start.z), collision, world, POCKET) < POCKET &&
            bestEscape(rest, collision, world, POCKET) < POCKET) {
            // Against the edge of the world the pocket is closed by the map's end, not by footprints: those are no pockets to count.
            const { bounds } = world;
            if (start.x < bounds.minX + POCKET || start.x > bounds.maxX - POCKET || start.z < bounds.minZ + POCKET || start.z > bounds.maxZ - POCKET) return;
            enclosed.push(`${building.id} at ${start.x.toFixed(2)}, ${start.z.toFixed(2)}`);
            return;
          }
          const { x, z } = rest.position;
          failures.push(`${label}: stuck in ${rest.mode} at ${x.toFixed(2)}, ${z.toFixed(2)} (escape ${escape.toFixed(2)} m)`);
        }
      });
    });
    console.log(`fuzz: ${solids.length} solid buildings, ${runs} runs, ${runs * STEPS} steps, ${failures.length} failures, no free start: ${uncovered.join(" ") || "none"}; enclosed pockets: ${enclosed.join("; ") || "none"}`);
    expect(failures.slice(0, 15), `${failures.length} failures`).toEqual([]);
    // Footprints completely walled in by their neighbours cannot be walked up to.
    const mapped = (id: string): boolean => /^(way|relation)\//.test(id);
    expect(uncovered.filter(mapped).length).toBeLessThanOrEqual(solids.length * 0.015);
    // A hand-built landmark is many prisms: treads, stand rows and columns lie against or inside their
    // siblings, so single pieces may be unreachable. The landmark as a whole must still be approached.
    const reached = new Set(solids.filter((b) => !mapped(b.id) && !uncovered.includes(b.id)).map((b) => b.id.split("/")[0]));
    const unreached = new Set(solids.filter((b) => !mapped(b.id)).map((b) => b.id.split("/")[0]).filter((name) => !reached.has(name)));
    expect([...unreached], "landmarks with no approachable piece").toEqual([]);
    expect(enclosed.length).toBeLessThanOrEqual(runs * 0.003);
  }, 600_000);
});
