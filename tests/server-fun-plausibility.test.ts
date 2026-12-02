/** Fun Mode speeds are allowed only for a peer who said Fun Mode is on; teleports fail for everyone. */
import { describe, expect, it } from "vitest";
import { CAPS, PROTOCOL_VERSION } from "../src/net/protocol.ts";
import { MpClient, type SocketLike } from "../src/net/mpClient.ts";
import { plausible } from "../server/gateway.ts";
import { clientControl } from "../server/validate.ts";

const state = (x: number) => ({
  position: { x, y: 0, z: 0 },
  verticalSpeed: 0,
  mode: "ground" as const,
  facing: 0,
  anim: "run" as const,
  rideAvailable: false,
  mounted: false,
  airJumps: 0,
});

/** Moves at `speed` m/s for two seconds in 15 Hz steps; true if every step passes. */
const run = (speed: number, fun: boolean): boolean => {
  const history = [{ state: state(0), time: 0 }];
  for (let i = 1; i <= 30; i++) {
    const next = { state: state((speed * i) / 15), time: i / 15 };
    if (!plausible(history, next, fun)) return false;
    history.push(next);
  }
  return true;
};

describe("Fun Mode plausibility per peer", () => {
  it("accepts a web zip speed for a fun peer and rejects it for a normal peer", () => {
    expect(run(13, true)).toBe(true);
    expect(run(13, false)).toBe(false);
  });

  it("rejects a teleport for both", () => {
    for (const fun of [true, false]) {
      expect(plausible([{ state: state(0), time: 0 }], { state: state(80), time: 0.1 }, fun)).toBe(false);
    }
  });

  it("parses the fun message strictly", () => {
    expect(clientControl('{"t":"fun","on":true}')).toEqual({ t: "fun", on: true });
    expect(() => clientControl('{"t":"fun","on":1}')).toThrow();
  });
});

class Fake implements SocketLike {
  binaryType: BinaryType = "blob";
  sent: string[] = [];
  onopen: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  send(data: unknown): void { if (typeof data === "string") this.sent.push(data); }
  close(): void {}
}

describe("client fun flag", () => {
  const join = (caps?: string[]) => {
    const socket = new Fake();
    const client = new MpClient({ open: () => socket });
    client.setFun(true);
    client.connect("http://127.0.0.1:8787", "A".repeat(43));
    socket.onopen?.({});
    socket.sent.length = 0;
    socket.onmessage?.({ data: JSON.stringify({ t: "welcome", v: PROTOCOL_VERSION, id: 1, room: "campus", peers: [], ...(caps ? { caps } : {}) }) });
    return { client, socket };
  };

  it("says Fun Mode is on once the server advertises fun, and on changes only", () => {
    const { client, socket } = join([CAPS.activity, CAPS.fun]);
    expect(socket.sent.map((m) => JSON.parse(m))).toEqual([{ t: "fun", on: true }]);
    client.setFun(false);
    client.setFun(false);
    expect(socket.sent.map((m) => JSON.parse(m).on)).toEqual([true, false]);
  });

  it("sends nothing to an old server", () => {
    const { client, socket } = join();
    client.setFun(false);
    client.setFun(true);
    expect(socket.sent).toEqual([]);
  });
});
