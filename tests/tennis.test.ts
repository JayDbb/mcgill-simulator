import { describe, expect, it } from "vitest";
import { createAi, LEVELS, predictIntercept, stepAi, type AiLevel } from "../src/activities/tennis/ai.ts";
import { aimedVelocity, createBall, PHYSICS, stepBall, type BallState } from "../src/activities/tennis/ball.ts";
import { blockLayout, COURT, courtAt, courtFrame, courtPlaces, netHeightAt } from "../src/activities/tennis/court.ts";
import { TennisGame, type GameInput } from "../src/activities/tennis/game.ts";
import { mulberry32 } from "../src/activities/tennis/rng.ts";
import { afterFault, isIn, judgeBounce, newRally, recordHit, serviceBox } from "../src/activities/tennis/rules.ts";
import { addPoint, deuceCourt, newScore, pointLabels, serverOf, type Side } from "../src/activities/tennis/scoring.ts";
import { aimDirection, contactQuality, idleSwing, release, returnVelocity, startCharge, stepSwing, SWING } from "../src/activities/tennis/swing.ts";

const DT = 1 / 60;

function fly(ball: BallState, seconds: number): { ball: BallState; types: string[] } {
  const types: string[] = [];
  let b = ball;
  for (let i = 0; i < seconds * 60; i++) {
    const r = stepBall(b, DT);
    b = r.ball;
    for (const e of r.events) types.push(e.type);
  }
  return { ball: b, types };
}

describe("court geometry", () => {
  it("uses ITF dimensions and a net that sags to its middle", () => {
    expect(COURT.length).toBeCloseTo(23.77, 2);
    expect(COURT.halfWidth * 2).toBeCloseTo(10.97, 2);
    expect(COURT.singlesHalfWidth * 2).toBeCloseTo(8.23, 2);
    expect(netHeightAt(0)).toBeCloseTo(0.914, 3);
    expect(netHeightAt(COURT.halfWidth + COURT.postOffset)).toBeCloseTo(1.07, 3);
  });

  it("lays the four courts as a 2 x 2 block inside the mapped pitch", () => {
    const layout = blockLayout();
    const places = courtPlaces(layout);
    expect(places).toHaveLength(4);
    expect(layout.halfAlong * 2).toBeGreaterThan(2 * COURT.length);
    expect(layout.halfAcross * 2).toBeGreaterThan(2 * COURT.width);
    for (const p of places) expect(courtAt(layout, p.x, p.z)?.index).toBe(p.index);
    expect(courtAt(layout, layout.centre.x, layout.centre.z, 0)).toBeNull();
  });

  it("maps world to court frame with the player at +z, and back", () => {
    const layout = blockLayout();
    const place = courtPlaces(layout)[0]!;
    for (const sign of [1, -1]) {
      const start = { x: place.x + layout.along.x * sign * 9, z: place.z + layout.along.z * sign * 9 };
      const frame = courtFrame(layout, place, start);
      const c = frame.toCourt(start.x, start.z);
      expect(c.z).toBeCloseTo(9, 5);
      expect(c.x).toBeCloseTo(0, 5);
      const w = frame.toWorld(c.x, c.z);
      expect(w.x).toBeCloseTo(start.x, 5);
      expect(w.z).toBeCloseTo(start.z, 5);
      const d = frame.dirToWorld(...(Object.values(frame.dirToCourt(0.6, 0.8)) as [number, number]));
      expect(d.x).toBeCloseTo(0.6, 5);
      expect(d.z).toBeCloseTo(0.8, 5);
    }
  });
});

describe("ball physics", () => {
  it("falls under gravity and bounces with restitution", () => {
    const first = stepBall(createBall({ x: 0, y: 2, z: 5 }), DT);
    expect(first.ball.vel.y).toBeCloseTo(-PHYSICS.gravity * DT, 1);
    let b = createBall({ x: 0, y: 2, z: 5 });
    let impact = 0;
    let after = 0;
    for (let i = 0; i < 200 && !after; i++) {
      const before = b.vel.y;
      const r = stepBall(b, DT);
      b = r.ball;
      if (r.events.some((e) => e.type === "bounce")) {
        impact = -before;
        after = b.vel.y;
      }
    }
    expect(impact).toBeGreaterThan(5);
    expect(after / impact).toBeGreaterThan(0.6);
    expect(after / impact).toBeLessThan(0.9);
  });

  it("settles to a dead ball", () => {
    const { ball } = fly(createBall({ x: 0, y: 1, z: 5 }), 12);
    expect(ball.dead).toBe(true);
    expect(ball.pos.y).toBeCloseTo(COURT.ball.radius, 3);
  });

  it("stops at the net when it flies low, and clears it when it flies high", () => {
    const low = fly(createBall({ x: 0, y: 0.6, z: 8 }, { x: 0, y: 1, z: -15 }), 1);
    expect(low.types).toContain("net");
    expect(low.ball.pos.z).toBeGreaterThan(0);
    const high = fly(createBall({ x: 0, y: 2, z: 8 }, { x: 0, y: 3, z: -15 }), 0.8);
    expect(high.types).not.toContain("net");
    expect(high.ball.pos.z).toBeLessThan(0);
  });

  it("stops at the fence instead of leaving", () => {
    const { ball, types } = fly(createBall({ x: 0, y: 1.5, z: -8 }, { x: 0, y: 2, z: -30 }), 2);
    expect(types).toContain("fence");
    expect(Math.abs(ball.pos.z)).toBeLessThanOrEqual(PHYSICS.fenceHalfLength);
    const side = fly(createBall({ x: 0, y: 1.5, z: 8 }, { x: 25, y: 2, z: 0 }), 2);
    expect(side.types).toContain("fence");
    expect(Math.abs(side.ball.pos.x)).toBeLessThanOrEqual(PHYSICS.fenceHalfWidth + 1e-9);
  });

  it("lands an aimed shot near its target and over the net", () => {
    const from = { x: 1, y: 1, z: 10 };
    const target = { x: -2, z: -7 };
    const vel = aimedVelocity(from, target, 18);
    let b = createBall(from, vel);
    let landing: { x: number; z: number } | null = null;
    let netTouched = false;
    for (let i = 0; i < 300 && !landing; i++) {
      const r = stepBall(b, DT);
      b = r.ball;
      netTouched ||= r.events.some((e) => e.type === "net");
      const bounce = r.events.find((e) => e.type === "bounce");
      if (bounce && bounce.type === "bounce") landing = { x: bounce.x, z: bounce.z };
    }
    expect(netTouched).toBe(false);
    expect(Math.hypot(landing!.x - target.x, landing!.z - target.z)).toBeLessThan(1.2);
  });
});

describe("scoring", () => {
  const play = (points: Side[], games = 2) => points.reduce((s, who) => addPoint(s, who), newScore(games));

  it("counts 0, 15, 30, 40 and wins a game at four points", () => {
    expect(pointLabels(play([0, 0]))).toEqual(["30", "0"]);
    expect(pointLabels(play([0, 0, 0]))).toEqual(["40", "0"]);
    const won = play([0, 0, 0, 0]);
    expect(won.games).toEqual([1, 0]);
    expect(won.points).toEqual([0, 0]);
  });

  it("needs two clear points after deuce, with advantage", () => {
    const deuce = play([0, 0, 0, 1, 1, 1]);
    expect(pointLabels(deuce)).toEqual(["40", "40"]);
    const ad = addPoint(deuce, 1);
    expect(pointLabels(ad)).toEqual(["40", "Ad"]);
    const back = addPoint(ad, 0);
    expect(pointLabels(back)).toEqual(["40", "40"]);
    expect(addPoint(addPoint(back, 0), 0).games).toEqual([1, 0]);
  });

  it("ends the match at the target games and ignores later points", () => {
    const done = play([0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0]);
    expect(done.winner).toBe(0);
    expect(addPoint(done, 1)).toBe(done);
  });

  it("swaps server each game and the court each point", () => {
    let s = newScore(3, 0);
    expect(serverOf(s)).toBe(0);
    expect(deuceCourt(s)).toBe(true);
    s = addPoint(s, 0);
    expect(deuceCourt(s)).toBe(false);
    s = [0, 0, 0].reduce((a, w) => addPoint(a, w as Side), s);
    expect(serverOf(s)).toBe(1);
  });
});

describe("referee", () => {
  it("sends a serve to the diagonal box", () => {
    expect(serviceBox(0, true)).toEqual({ zSign: -1, xSign: -1 });
    expect(serviceBox(0, false)).toEqual({ zSign: -1, xSign: 1 });
    expect(serviceBox(1, true)).toEqual({ zSign: 1, xSign: 1 });
  });

  it("judges serves and rallies by where the ball first lands", () => {
    const serve = recordHit(newRally(0), 0);
    expect(isIn(serve, -2, -4, true)).toBe(true);
    expect(isIn(serve, 2, -4, true)).toBe(false);
    expect(isIn(serve, -2, -8, true)).toBe(false);
    const rally = recordHit(recordHit(newRally(0), 0), 1);
    expect(isIn(rally, 3, 10, true)).toBe(true);
    expect(isIn(rally, 4.6, 10, true)).toBe(false);
    expect(isIn(rally, 3, 12.5, true)).toBe(false);
    expect(isIn(rally, 3, -5, true)).toBe(false);
  });

  it("gives a point for an out ball, and for a double bounce", () => {
    const rally = recordHit(recordHit(newRally(0), 0), 1);
    expect(judgeBounce(rally, { type: "bounce", x: 6, z: 5, speed: 5 }, 1, true).verdict).toEqual({ type: "point", winner: 0, reason: "out" });
    const landed = judgeBounce(rally, { type: "bounce", x: 2, z: 5, speed: 5 }, 1, true).rally;
    expect(judgeBounce(landed, { type: "bounce", x: 2, z: 6, speed: 3 }, 2, true).verdict).toEqual({ type: "point", winner: 1, reason: "winner" });
  });

  it("allows a second serve, then a double fault loses the point", () => {
    const one = afterFault(newRally(0));
    expect(one.rally.serveNumber).toBe(2);
    expect(afterFault(one.rally).verdict).toEqual({ type: "point", winner: 1, reason: "double-fault" });
  });
});

describe("swing", () => {
  it("makes power from the hold and contacts a fixed moment after the release", () => {
    let s = startCharge(idleSwing());
    for (let i = 0; i < 20; i++) s = stepSwing(s, DT);
    const gentle = s.power;
    for (let i = 0; i < 40; i++) s = stepSwing(s, DT);
    expect(s.power).toBeGreaterThan(gentle);
    expect(s.power).toBeLessThanOrEqual(1);
    s = release(s);
    let contactAt = -1;
    for (let i = 1; i < 60 && s.phase !== "idle"; i++) {
      s = stepSwing(s, DT);
      if (s.contact) contactAt = i * DT;
    }
    expect(contactAt).toBeCloseTo(SWING.contactDelay, 1);
    expect(s.phase).toBe("idle");
  });

  it("rates contact by reach and position", () => {
    const player = { x: 0, z: 9 };
    expect(contactQuality(player, { x: 0, y: 1, z: 9 - SWING.idealDistance }, false).quality).toBeGreaterThan(0.9);
    expect(contactQuality(player, { x: 4, y: 1, z: 9 }, false).reached).toBe(false);
    expect(contactQuality(player, { x: 0, y: 4.5, z: 9 }, false).reached).toBe(false);
    const stretched = contactQuality(player, { x: 2, y: 0.3, z: 9 }, false).quality;
    expect(stretched).toBeLessThan(0.7);
  });

  it("aims toward the net whatever the player faces, and lands in court on a good hit", () => {
    const dir = aimDirection({ x: 0, z: 1 }, 1);
    expect(dir.z).toBeLessThan(0);
    const from = { x: 0, y: 1, z: 9 };
    let inCourt = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const vel = returnVelocity(from, { x: 0, z: -1 }, 1, 0.55, 1, mulberry32(seed));
      const b = fly(createBall(from, vel), 1.6);
      const bounce = (() => {
        let st = createBall(from, vel);
        for (let i = 0; i < 200; i++) {
          const r = stepBall(st, DT);
          st = r.ball;
          const e = r.events.find((x) => x.type === "bounce");
          if (e && e.type === "bounce") return e;
        }
        return null;
      })();
      expect(b.types).not.toContain("net");
      if (bounce && Math.abs(bounce.x) <= COURT.singlesHalfWidth && bounce.z < 0 && bounce.z > -COURT.halfLength) inCourt++;
    }
    expect(inCourt).toBeGreaterThan(25);
  });
});

describe("opponent", () => {
  it("predicts a bounce on its half and returns balls within reach", () => {
    const ball = createBall({ x: 1, y: 1.4, z: 1 }, { x: -0.5, y: 1, z: -14 });
    const hit = predictIntercept(ball);
    expect(hit).not.toBeNull();
    expect(hit!.z).toBeLessThan(0);
  });

  it("returns most easy balls with the feeder and misses more at the normal level when stretched", () => {
    const returns = (level: AiLevel, seed: number): number => {
      const rng = mulberry32(seed);
      let hits = 0;
      for (let n = 0; n < 40; n++) {
        let ai = createAi();
        let ball = createBall({ x: (rng() - 0.5) * 6, y: 1.6, z: 8 }, aimedVelocity({ x: 0, y: 1.6, z: 8 }, { x: (rng() - 0.5) * 6, z: -(4 + rng() * 6) }, 16));
        for (let i = 0; i < 400; i++) {
          const r = stepAi(ai, ball, true, { x: 0, z: 9 }, level, rng, DT);
          ai = r.ai;
          if (r.hit) {
            hits++;
            break;
          }
          ball = stepBall(ball, DT).ball;
        }
      }
      return hits;
    };
    expect(returns(LEVELS.feeder, 3)).toBeGreaterThan(34);
    expect(returns(LEVELS.easy, 3)).toBeLessThan(returns(LEVELS.feeder, 3) + 1);
  });
});

/** A scripted player: serves and returns by holding briefly and releasing when the ball is near. */
function drive(game: TennisGame, seconds: number, onStep?: (game: TennisGame) => void): void {
  let down = false;
  let heldFor = 0;
  const input: GameInput = { player: { x: 0, z: 10 }, facing: { x: 0, z: -1 }, down: false };
  for (let i = 0; i < seconds * 60; i++) {
    const b = game.ball.pos;
    const ballVy = game.ball.vel.y;
    const serving = game.phase === "serve" && game.rally.server === 0;
    if (serving) {
      if (!down && game.inHand && game.swing.phase === "idle") {
        down = true;
        heldFor = 0;
      }
      // Release a little before the toss peaks (about 0.5 s), so contact is near the top.
      if (down && heldFor > 0.42) down = false;
    } else if (game.phase === "rally" && game.rally.hitter === 1) {
      input.player = { x: Math.max(-4, Math.min(4, b.x)), z: Math.max(3, Math.min(11, b.z + 0.8)) };
      if (!down && game.swing.phase === "idle" && b.z > 0 && b.z < 11 && b.y < 1.7 && ballVy < 1 && Math.hypot(b.x - input.player.x, b.z - input.player.z) < 2) {
        down = true;
        heldFor = 0;
      }
      if (down && heldFor > 0.05) down = false;
    } else {
      down = false;
    }
    heldFor += DT;
    input.down = down;
    game.step(input, DT);
    onStep?.(game);
  }
}

describe("a game", () => {
  it("serves, plays on and scores a point", () => {
    const game = new TennisGame("match", "normal", 7, 1);
    const seen: string[] = [];
    drive(game, 90, (g) => g.events.forEach((e) => seen.push(e.type)));
    expect(seen).toContain("toss");
    expect(seen).toContain("hit");
    expect(seen).toContain("bounce");
    expect(seen).toContain("point");
  });

  it("ends a one-game match with a winner and then holds still", () => {
    const game = new TennisGame("match", "normal", 11, 1);
    drive(game, 600);
    expect(game.score.winner).not.toBeNull();
    expect(game.phase).toBe("over");
    expect(game.step({ player: { x: 0, z: 10 }, facing: { x: 0, z: -1 }, down: false }, DT)).toEqual([]);
  });

  it("does not score in practice and keeps feeding", () => {
    const game = new TennisGame("practice", "normal", 5);
    let points = 0;
    drive(game, 120, (g) => g.events.forEach((e) => e.type === "point" && points++));
    expect(points).toBeGreaterThan(0);
    expect(game.score.games).toEqual([0, 0]);
    expect(game.score.points).toEqual([0, 0]);
    expect(game.phase).not.toBe("over");
  });

  it("calls a missed toss a fault, then a double fault gives the receiver the point", () => {
    const game = new TennisGame("match", "normal", 3, 2);
    const kinds: string[] = [];
    const input: GameInput = { player: { x: 0, z: 10 }, facing: { x: 0, z: -1 }, down: false };
    for (let i = 0; i < 60 * 20; i++) {
      // Toss and keep holding: the ball falls untouched.
      input.down = game.phase === "serve" && game.rally.server === 0;
      game.step(input, DT);
      game.events.forEach((e) => kinds.push(e.type));
      if (kinds.includes("point")) break;
    }
    expect(kinds.filter((k) => k === "fault")).toHaveLength(2);
    expect(game.score.points[1]).toBe(1);
  });
});

describe("tennis features", () => {
  it("are offered on a court and not elsewhere, and E starts the match", async () => {
    const { FeatureRegistry } = await import("../src/features/registry.ts");
    const { tennisFeatures } = await import("../src/activities/tennis/feature.ts");
    const place = courtPlaces(blockLayout())[0]!;
    let started: string | null = null;
    const fakeTennis = {
      offered: () => true,
      active: false,
      prompt: () => null,
      state: () => null,
      start: (mode: string) => { started = mode; },
      stop: () => {},
    };
    const state = { x: place.x, z: place.z };
    const registry = new FeatureRegistry({
      language: () => "en",
      context: () => ({ inGame: true, playing: true, onFoot: true, season: "autumn", x: state.x, z: state.z, now: 0 }),
    });
    for (const feature of tennisFeatures(fakeTennis as never)) registry.register(feature);
    expect(registry.listed().map((f) => f.id)).toEqual(["tennis", "tennis-practice"]);
    expect(registry.contextAction()).toBe(true);
    expect(started).toBe("match");
    state.x += 200;
    expect(registry.listed()).toEqual([]);
    expect(registry.contextAction()).toBe(false);
  });
});
