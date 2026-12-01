/** The bicycle's procedural sounds: bell, tyres and freewheel, all behind the mute switch. */
import { describe, expect, it } from "vitest";
import { createAmbientAudio, rideVoice, type RideSound } from "../src/audio/ambient.ts";
import { Input } from "../src/player/input.ts";

/** Just enough of Web Audio to count what is started and read what the gains are asked for. */
function fakeAudio() {
  const started: string[] = [];
  const targets: number[] = [];
  const param = (watch = false) => ({
    value: 0,
    setValueAtTime: () => {},
    exponentialRampToValueAtTime: () => {},
    setTargetAtTime: (value: number) => { if (watch) targets.push(value); },
  });
  const node = (kind: string) => ({
    connect: () => {}, start: () => { started.push(kind); }, stop: () => {},
    gain: param(true), frequency: param(), Q: param(), type: "", buffer: null, loop: false,
  });
  class AudioContext {
    currentTime = 1;
    sampleRate = 100;
    destination = {};
    createGain = () => node("gain");
    createBiquadFilter = () => ({ ...node("filter"), gain: param() });
    createOscillator = () => node("oscillator");
    createBufferSource = () => node("noise");
    createBuffer = (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
    resume = () => Promise.resolve();
    close = () => Promise.resolve();
  }
  return { target: { AudioContext } as unknown as typeof globalThis, started, targets };
}

const rolling: RideSound = { speed: 7, coasting: true, braking: false, snow: true };

describe("bicycle audio", () => {
  it("rings the bell and rolls only when unmuted", () => {
    const fake = fakeAudio();
    const audio = createAmbientAudio(fake.target);
    expect(audio.bell()).toBe(false);
    audio.setSettings({ muted: true, volume: 0.5 });
    audio.unlock();
    const beds = fake.started.length;
    expect(audio.bell()).toBe(false);
    audio.ride(rolling);
    expect(fake.started).toHaveLength(beds);

    audio.setSettings({ muted: false, volume: 0.5 });
    expect(audio.bell()).toBe(true);
    expect(fake.started.filter((kind) => kind === "oscillator")).toHaveLength(4);
    // A second press while it still rings adds nothing.
    expect(audio.bell()).toBe(false);
    fake.targets.length = 0;
    audio.ride(rolling);
    expect(Math.max(...fake.targets)).toBeCloseTo(rideVoice(rolling).gain, 6);
    // Muting while riding silences the tyres on the next frame.
    audio.setSettings({ muted: true, volume: 0.5 });
    fake.targets.length = 0;
    audio.ride(rolling);
    expect(fake.targets).toEqual([0]);
    audio.dispose();
  });

  it("is silent when stopped, louder with speed, and ticks only while coasting", () => {
    expect(rideVoice(null).gain).toBe(0);
    expect(rideVoice({ ...rolling, speed: 0 }).gain).toBe(0);
    expect(rideVoice(rolling).gain).toBeGreaterThan(rideVoice({ ...rolling, speed: 2 }).gain);
    expect(rideVoice(rolling).frequency).toBeGreaterThan(rideVoice({ ...rolling, snow: false }).frequency);
    expect(rideVoice(rolling).ticks).toBeGreaterThan(5);
    expect(rideVoice({ ...rolling, coasting: false }).ticks).toBe(0);
    expect(rideVoice({ ...rolling, braking: true }).gain).toBeGreaterThan(rideVoice(rolling).gain);
  });

  it("binds the bell to G", () => {
    const input = new Input({ addEventListener: () => {} } as unknown as Window);
    expect(input.getBindings().bell).toEqual(["KeyG"]);
  });
});
