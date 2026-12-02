/** FEAT-301.1: rooms, capacity retry, ping and reconnect. */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlayerState } from "../src/player/controller.ts";
import { ACTIVITY } from "../src/player/poseActivity.ts";
import { decodeActivity } from "../src/player/poseCodec.ts";
import { MpClient, roomCandidates, type SocketLike } from "../src/net/mpClient.ts";
import { CAPS, PROTOCOL_VERSION, WS_CLOSE } from "../src/net/protocol.ts";

class FakeSocket implements SocketLike {
  binaryType: BinaryType = "blob";
  sent: unknown[] = [];
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  send(data: unknown): void {
    this.sent.push(data);
  }
  close(code = 1000): void {
    this.onclose?.({ code });
  }
  open(): void {
    this.onopen?.({});
  }
  push(data: unknown): void {
    this.onmessage?.({ data });
  }
}

afterEach(() => {
  vi.useRealTimers();
});

describe("FEAT-301.1 MpClient", () => {
  it("lists campus then campus-2… when a room is full", () => {
    expect(roomCandidates("campus").slice(0, 3)).toEqual(["campus", "campus-2", "campus-3"]);
  });

  it("hellos, joins, and rotates on room-full close", () => {
    const sockets: FakeSocket[] = [];
    const client = new MpClient({
      open: () => {
        const socket = new FakeSocket();
        sockets.push(socket);
        return socket;
      },
    });
    client.connect("http://127.0.0.1:8787", "A".repeat(43));
    expect(client.status).toBe("connecting");
    expect(sockets).toHaveLength(1);
    sockets[0]!.open();
    expect(JSON.parse(String(sockets[0]!.sent[0]))).toMatchObject({
      t: "hello",
      v: PROTOCOL_VERSION,
      room: "campus",
    });
    sockets[0]!.push(JSON.stringify({
      t: "welcome",
      v: PROTOCOL_VERSION,
      id: 7,
      room: "campus",
      peers: [{ id: 2, publicId: "a".repeat(22), name: "Ada" }],
    }));
    expect(client.status).toBe("joined");
    expect(client.selfId).toBe(7);
    expect(client.peers.get(2)?.name).toBe("Ada");

    sockets[0]!.close(WS_CLOSE.roomFull);
    expect(sockets).toHaveLength(2);
    expect(client.room).toBe("campus-2");
  });

  it("reconnects with exponential backoff after an unexpected close", () => {
    vi.useFakeTimers();
    const sockets: FakeSocket[] = [];
    const client = new MpClient({
      open: () => {
        const socket = new FakeSocket();
        sockets.push(socket);
        return socket;
      },
    });
    client.connect("http://127.0.0.1:8787", "B".repeat(43));
    sockets[0]!.open();
    sockets[0]!.push(JSON.stringify({
      t: "welcome", v: PROTOCOL_VERSION, id: 1, room: "campus", peers: [],
    }));
    sockets[0]!.close(1006);
    expect(client.status).toBe("closed");
    vi.advanceTimersByTime(999);
    expect(sockets).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(sockets).toHaveLength(2);
  });

  it("reconnects a guest, whose hello token is empty", () => {
    vi.useFakeTimers();
    const sockets: FakeSocket[] = [];
    const client = new MpClient({
      open: () => {
        const socket = new FakeSocket();
        sockets.push(socket);
        return socket;
      },
    });
    client.connect("https://mcgillsimulator.com", "");
    sockets[0]!.open();
    sockets[0]!.close(1006);
    vi.advanceTimersByTime(1000);
    expect(sockets).toHaveLength(2);
    sockets[1]!.open();
    const hello = JSON.parse(String(sockets[1]!.sent[0]));
    expect(hello.token).toBe("");
  });
});

describe("capability handshake (deploy order: server first)", () => {
  const bounds = { minX: -500, maxX: 500, minZ: -500, maxZ: 500 };
  const state = { position: { x: 1, y: 0, z: 1 }, facing: 0, verticalSpeed: 0, mode: "ground", anim: "idle", mounted: false } as unknown as PlayerState;
  const join = (welcome: Record<string, unknown>) => {
    const socket = new FakeSocket();
    const client = new MpClient({ open: () => socket });
    client.connect("http://127.0.0.1:8787", "A".repeat(43));
    socket.open();
    socket.push(JSON.stringify({ t: "welcome", v: PROTOCOL_VERSION, id: 1, room: "campus", peers: [], ...welcome }));
    socket.sent.length = 0;
    return { client, socket };
  };
  const frame = (socket: FakeSocket): Uint8Array => socket.sent.find((m) => typeof m !== "string") as Uint8Array;

  it("sends only activity 0 and no fight or throw to an old server (welcome without caps)", () => {
    const { client, socket } = join({});
    expect(client.has(CAPS.activity)).toBe(false);
    client.sendPose(state, bounds, ACTIVITY.sled);
    expect(decodeActivity(frame(socket))).toBe(0);
    client.askFight(2);
    client.joinFight();
    client.setFightMute(true);
    client.sendThrow({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, p: 1 });
    expect(socket.sent.filter((m) => typeof m === "string")).toEqual([]);
  });

  it("sends the activity byte once the server advertises it, still no fight while the flag is off", () => {
    const { client, socket } = join({ caps: [CAPS.activity] });
    client.sendPose(state, bounds, ACTIVITY.tennis);
    expect(decodeActivity(frame(socket))).toBe(ACTIVITY.tennis);
    client.askFight(2);
    client.joinFight();
    client.setFightMute(true);
    client.sendThrow({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, p: 1 });
    expect(socket.sent.filter((m) => typeof m === "string")).toEqual([]);
  });

  it("sends fight messages when advertised, never throws from free roam, and forgets the match on a new connection", () => {
    const { client, socket } = join({ caps: [CAPS.activity, CAPS.match] });
    client.askFight(2);
    client.answerFight(2, true);
    client.answerFight(3, false);
    client.joinFight("west");
    client.leaveFight();
    client.sendThrow({ x: 1, y: 2, z: 3, yaw: 0.5, pitch: 0.1, p: 1 });
    expect(socket.sent.map((m) => JSON.parse(String(m)).t)).toEqual(["fightask", "fightyes", "fightno", "fightjoin", "fightleave"]);
    socket.sent.length = 0;
    socket.push(JSON.stringify({ t: "fightstart", arena: "west", team: "B", x: 1, z: 2, yaw: 0, roster: [{ id: 1, team: "B" }, { id: 4, team: "A" }] }));
    expect(client.match).toMatchObject({ arena: "west", team: "B" });
    client.sendThrow({ x: 1, y: 2, z: 3, yaw: 0.5, pitch: 0.1, p: 1 });
    expect(socket.sent.map((m) => JSON.parse(String(m)).t)).toEqual(["throw"]);
    socket.push(JSON.stringify({ t: "fightteam", id: 5, team: "A" }));
    socket.push(JSON.stringify({ t: "fightleft", id: 4 }));
    expect([...client.match!.members]).toEqual([[1, "B"], [5, "A"]]);
    socket.push(JSON.stringify({ t: "fightend" }));
    expect(client.match).toBeNull();
    expect(client.inbox.map((m) => m.t)).toEqual(["fightstart", "fightend"]);
    client.disconnect();
    expect(client.has(CAPS.activity)).toBe(false);
  });

  it("sends mute-all-fights again after a reconnect", () => {
    const { client, socket } = join({ caps: [CAPS.match] });
    client.setFightMute(true);
    socket.sent.length = 0;
    socket.push(JSON.stringify({ t: "welcome", v: PROTOCOL_VERSION, id: 2, room: "campus", peers: [], caps: [CAPS.match] }));
    expect(socket.sent.map((m) => JSON.parse(String(m)))).toEqual([{ t: "fightmute", on: true }]);
  });
});
