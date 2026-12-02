/** FEAT-301.1: rooms, capacity retry, ping and reconnect. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { MpClient, roomCandidates, type SocketLike } from "../src/net/mpClient.ts";
import { PROTOCOL_VERSION, WS_CLOSE } from "../src/net/protocol.ts";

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
