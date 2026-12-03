/** FEAT-309 client: device ticket in hello, replaced windows stay closed, and the WebAuthn calls (faked) . */
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeviceIdentity } from "../src/net/deviceIdentity.ts";
import { MpClient, type SocketLike } from "../src/net/mpClient.ts";
import { CAPS, DEVICE_PATHS, PROTOCOL_VERSION, WS_CLOSE } from "../src/net/protocol.ts";

class FakeSocket implements SocketLike {
  binaryType: BinaryType = "blob";
  sent: string[] = [];
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  send(data: unknown): void {
    this.sent.push(String(data));
  }
  close(code = 1000): void {
    this.onclose?.({ code });
  }
}

afterEach(() => vi.useRealTimers());

function setup() {
  const sockets: FakeSocket[] = [];
  const client = new MpClient({ open: () => { const s = new FakeSocket(); sockets.push(s); return s; } });
  const welcome = (socket: FakeSocket, extra: Record<string, unknown> = {}) =>
    socket.onmessage?.({ data: JSON.stringify({ t: "welcome", v: PROTOCOL_VERSION, id: 1, room: "campus", peers: [], caps: [CAPS.device], ...extra }) });
  return { sockets, client, welcome };
}

describe("MpClient device ticket", () => {
  it("sends no dev field without a ticket, so an older server never sees it", () => {
    const { sockets, client } = setup();
    client.connect("http://127.0.0.1:1", "");
    sockets[0]!.onopen?.({});
    expect(JSON.parse(sockets[0]!.sent[0]!)).not.toHaveProperty("dev");
  });

  it("sends the ticket as a guest, never beside a session token, and keeps the rotated ticket from the welcome", () => {
    const { sockets, client, welcome } = setup();
    const kept: string[] = [];
    client.onTicket = (t) => kept.push(t);
    const ticket = "T".repeat(43);
    client.setDeviceTicket(ticket);
    client.connect("http://127.0.0.1:1", "");
    sockets[0]!.onopen?.({});
    expect(JSON.parse(sockets[0]!.sent[0]!).dev).toBe(ticket);
    welcome(sockets[0]!, { ticket: "N".repeat(43) });
    expect(kept).toEqual(["N".repeat(43)]);

    const signed = setup();
    signed.client.setDeviceTicket(ticket);
    signed.client.connect("http://127.0.0.1:1", "S".repeat(43));
    signed.sockets[0]!.onopen?.({});
    expect(JSON.parse(signed.sockets[0]!.sent[0]!)).not.toHaveProperty("dev");
  });

  it("uses the new ticket when the connection drops and comes back", () => {
    vi.useFakeTimers();
    const { sockets, client, welcome } = setup();
    client.setDeviceTicket("A".repeat(43));
    client.connect("http://127.0.0.1:1", "");
    sockets[0]!.onopen?.({});
    welcome(sockets[0]!, { ticket: "B".repeat(43) });
    sockets[0]!.close(1006);
    vi.advanceTimersByTime(1500);
    sockets[1]!.onopen?.({});
    expect(JSON.parse(sockets[1]!.sent[0]!).dev).toBe("B".repeat(43));
  });

  it("stays closed when another window took over, instead of fighting for the body", () => {
    vi.useFakeTimers();
    const { sockets, client, welcome } = setup();
    client.connect("http://127.0.0.1:1", "");
    sockets[0]!.onopen?.({});
    welcome(sockets[0]!);
    sockets[0]!.close(WS_CLOSE.replaced);
    vi.advanceTimersByTime(60_000);
    expect(sockets).toHaveLength(1);
    expect(client.status).toBe("closed");
    expect(client.replaced).toBe(true);
    client.connect("http://127.0.0.1:1", "");
    expect(client.replaced).toBe(false);
    expect(sockets).toHaveLength(2);
  });

  it("drops a refused ticket and tells the caller", () => {
    vi.useFakeTimers();
    const { sockets, client } = setup();
    const refused = vi.fn();
    client.onTicketRejected = refused;
    client.setDeviceTicket("A".repeat(43));
    client.connect("http://127.0.0.1:1", "");
    sockets[0]!.onopen?.({});
    sockets[0]!.close(WS_CLOSE.unauthorized);
    expect(refused).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1500);
    sockets[1]!.onopen?.({});
    expect(JSON.parse(sockets[1]!.sent[0]!)).not.toHaveProperty("dev");
  });

  it("asks for a pairing code only from a server that advertises device, and keeps it", () => {
    const { sockets, client, welcome } = setup();
    client.connect("http://127.0.0.1:1", "");
    sockets[0]!.onopen?.({});
    welcome(sockets[0]!, { caps: [] });
    client.requestPairCode();
    expect(sockets[0]!.sent).toHaveLength(1); // only the hello
    welcome(sockets[0]!);
    client.requestPairCode();
    expect(JSON.parse(sockets[0]!.sent[1]!)).toEqual({ t: "pair" });
    sockets[0]!.onmessage?.({ data: JSON.stringify({ t: "paircode", code: "ABCD2345", ttl: 300 }) });
    expect(client.livePairCode()).toBe("ABCD2345");
  });
});

function store() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("DeviceIdentity", () => {
  const bytes = (n: number) => new Uint8Array(n).fill(7).buffer;
  const reply = (body: unknown, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);

  it("never calls the authenticator for a person who did not turn it on, and keeps no secret on disk", async () => {
    const get = vi.fn();
    const http = vi.fn();
    const id = new DeviceIdentity("http://x", { fetch: http as never, credentials: { get, create: vi.fn() }, local: store(), session: store() });
    expect(id.enabled()).toBe(false);
    expect(await id.restore()).toBeNull();
    expect(get).not.toHaveBeenCalled();
    expect(http).not.toHaveBeenCalled();
  });

  it("restores a stored ticket without asking the authenticator, and forgets it on request", async () => {
    const get = vi.fn();
    const session = store();
    const id = new DeviceIdentity("http://x", { fetch: vi.fn() as never, credentials: { get, create: vi.fn() }, local: store(), session });
    id.saveTicket("Z".repeat(43));
    expect(await id.restore()).toBe("Z".repeat(43));
    id.forgetTicket();
    expect(id.storedTicket()).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it("signs a server challenge with the stored credential and keeps only the credential id", async () => {
    const local = store();
    local.setItem("mcgill.device.v1", "AAAA");
    const calls: { path: string; body: Record<string, string> }[] = [];
    const http = vi.fn((url: string, init: { body: string }) => {
      const path = new URL(url).pathname;
      calls.push({ path, body: JSON.parse(init.body) as Record<string, string> });
      return path === DEVICE_PATHS.challenge ? reply({ challenge: "Q".repeat(43) }) : reply({ ticket: "K".repeat(43) });
    });
    const get = vi.fn<(o: { publicKey: { userVerification: string } }) => Promise<unknown>>(() => Promise.resolve({
      rawId: bytes(4),
      response: { clientDataJSON: bytes(8), authenticatorData: bytes(37), signature: bytes(8) },
    }));
    const id = new DeviceIdentity("http://x/", { fetch: http as never, credentials: { get, create: vi.fn() } as never, local, session: store() });
    expect(await id.restore()).toBe("K".repeat(43));
    expect(get.mock.calls[0]![0].publicKey.userVerification).toBe("discouraged");
    expect(calls.map((c) => c.path)).toEqual([DEVICE_PATHS.challenge, DEVICE_PATHS.assert]);
    expect(Object.keys(calls[1]!.body).sort()).toEqual(["authenticatorData", "challenge", "clientDataJSON", "credentialId", "signature"]);
  });

  it("gives up quietly when the server has no such feature or the person cancels", async () => {
    const local = store();
    local.setItem("mcgill.device.v1", "AAAA");
    const noServer = new DeviceIdentity("http://x", { fetch: (() => reply({}, false)) as never, credentials: { get: vi.fn(), create: vi.fn() }, local, session: store() });
    expect(await noServer.restore()).toBeNull();
    const cancelled = new DeviceIdentity("http://x", {
      fetch: (() => reply({ challenge: "Q".repeat(43) })) as never,
      credentials: { get: () => Promise.reject(new Error("NotAllowedError")), create: vi.fn() },
      local, session: store(),
    });
    expect(await cancelled.restore()).toBeNull();
  });

  it("trades a pairing code for a ticket", async () => {
    const http = vi.fn(() => reply({ ticket: "P".repeat(43) }));
    const id = new DeviceIdentity("http://x", { fetch: http as never, credentials: null, local: store(), session: store() });
    expect(await id.claim("ABCD-2345")).toBe("P".repeat(43));
    expect(JSON.parse((http.mock.calls[0] as unknown as [string, { body: string }])[1].body)).toEqual({ code: "ABCD-2345" });
    expect(id.supported()).toBe(false);
  });
});
