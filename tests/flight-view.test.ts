/** FEAT-223: the flight pose, the chase camera extras, the wind, the HUD text, the key. No DOM. */
import { describe, expect, it } from "vitest";
import { flyVoice } from "../src/audio/ambient.ts";
import { flightViewTarget, STEADY, stepFlightView } from "../src/camera/flightCamera.ts";
import { DEFAULT_BINDINGS, ACTIONS } from "../src/player/input.ts";
import { flightReadout, speedLineOpacity } from "../src/player/flightFeature.ts";
import { flightSeat, withFlight, type FlightAction } from "../src/render/character/flightPose.ts";
import { clipPose } from "../src/render/character/pose.ts";
import { KEY_BINDING_ROWS } from "../src/ui/bindingRows.ts";
import { messages } from "../src/ui/locale.ts";

const action = (patch: Partial<FlightAction> = {}): FlightAction => ({ weight: 1, pitch: 0, bank: 0, time: 0, speed: 20, ...patch });

describe("FEAT-223 flight pose", () => {
  it("spreads the arms out to the sides and tips the figure flat, head forward", () => {
    const pose = withFlight(clipPose("idle", 0, 0), action());
    expect(pose.joints.armR[2]).toBeGreaterThan(1.2);
    expect(pose.joints.armL[2]).toBeLessThan(-1.2);
    const seat = flightSeat(action())!;
    // A forward tip of a quarter turn, centred on the body.
    expect(seat.pitch).toBeCloseTo(-Math.PI / 2, 5);
    expect(seat.seat).toBeLessThan(-0.8);
  });

  it("fades in with the weight and leaves the figure alone at zero", () => {
    const stand = clipPose("idle", 0, 0);
    expect(withFlight(stand, action({ weight: 0 })).joints.armR).toEqual(stand.joints.armR);
    expect(flightSeat(action({ weight: 0 }))).toBeUndefined();
    expect(flightSeat(undefined)).toBeUndefined();
    const half = withFlight(stand, action({ weight: 0.5 }));
    expect(half.joints.armR[2]).toBeGreaterThan(stand.joints.armR[2]);
    expect(half.joints.armR[2]).toBeLessThan(withFlight(stand, action()).joints.armR[2]);
  });

  it("rolls into a bank, raises the nose with a climb, and holds still with reduced motion", () => {
    expect(flightSeat(action({ bank: 0.6 }))!.twist).toBeGreaterThan(0.3);
    expect(flightSeat(action({ bank: -0.6 }))!.twist).toBeLessThan(-0.3);
    expect(flightSeat(action({ pitch: 0.8 }))!.pitch).toBeGreaterThan(flightSeat(action())!.pitch);
    const stand = clipPose("idle", 0, 0);
    const a = withFlight(stand, action({ still: true, time: 0.1 }));
    const b = withFlight(stand, action({ still: true, time: 0.4 }));
    expect(a.joints.armR).toEqual(b.joints.armR);
    expect(withFlight(stand, action({ time: 0.1 })).joints.armR).not.toEqual(withFlight(stand, action({ time: 0.4 })).joints.armR);
  });
});

describe("FEAT-223 chase camera", () => {
  it("pulls back, widens and rolls with speed and bank, and is steady on foot", () => {
    expect(flightViewTarget(null, 0, false)).toEqual(STEADY);
    const fast = flightViewTarget(40, 0.75, false);
    expect(fast.zoom).toBeGreaterThan(1.5);
    expect(fast.fov).toBeGreaterThan(1.1);
    expect(fast.roll).toBeLessThan(0);
    expect(flightViewTarget(20, 0, false).zoom).toBeLessThan(fast.zoom);
  });

  it("keeps the picture steady with reduced motion: no roll, no change of view", () => {
    const calm = flightViewTarget(40, 0.75, true);
    expect(calm.roll).toBe(0);
    expect(calm.fov).toBe(1);
  });

  it("eases toward the target in any frame rate and settles exactly on it", () => {
    const target = flightViewTarget(40, 0, false);
    let a = STEADY;
    let b = STEADY;
    for (let i = 0; i < 60; i++) a = stepFlightView(a, target, 1 / 60);
    for (let i = 0; i < 30; i++) b = stepFlightView(b, target, 1 / 30);
    expect(a.zoom).toBeCloseTo(b.zoom, 3);
    expect(a.zoom).toBeGreaterThan(1.5);
    let ended = a;
    for (let i = 0; i < 600; i++) ended = stepFlightView(ended, STEADY, 1 / 60);
    expect(ended).toEqual(STEADY);
  });
});

describe("FEAT-223 wind, speed lines and HUD text", () => {
  it("the wind is silent at a standstill or off, and louder and brighter with speed", () => {
    expect(flyVoice(null).gain).toBe(0);
    expect(flyVoice({ speed: 1 }).gain).toBe(0);
    const slow = flyVoice({ speed: 12 });
    const fast = flyVoice({ speed: 40 });
    expect(fast.gain).toBeGreaterThan(slow.gain);
    expect(fast.frequency).toBeGreaterThan(slow.frequency);
    expect(flyVoice({ speed: 400 }).gain).toBeLessThan(0.25);
  });

  it("speed lines are subtle, absent below cruise and absent with reduced motion", () => {
    expect(speedLineOpacity(18, false)).toBe(0);
    expect(speedLineOpacity(40, false)).toBeGreaterThan(0.3);
    expect(speedLineOpacity(40, false)).toBeLessThanOrEqual(0.5);
    expect(speedLineOpacity(40, true)).toBe(0);
  });

  it("the readout names altitude and speed in both languages", () => {
    expect(flightReadout(123.4, 27.6, "en")).toBe("Altitude 123 m · Speed 28 m/s");
    expect(flightReadout(123.4, 27.6, "fr")).toBe("Altitude 123 m · Vitesse 28 m/s");
  });
});

describe("FEAT-223 key and strings", () => {
  it("has a free default key, a settings row and strings in both languages", () => {
    expect(DEFAULT_BINDINGS.fly).toEqual(["KeyX", "Digit5"]);
    const taken = ACTIONS.filter((a) => a !== "fly" && a !== "glider").flatMap((a) => DEFAULT_BINDINGS[a]);
    expect(taken).not.toContain("Digit5");
    expect(taken).not.toContain("KeyX");
    expect(KEY_BINDING_ROWS.some((row) => row.action === "fly" && row.label === "bindFly")).toBe(true);
    expect(messages.en.bindFly).toMatch(/fly/i);
    expect(messages.fr.bindFly).toMatch(/voler/i);
  });
});
