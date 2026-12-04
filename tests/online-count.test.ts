import { describe, expect, it } from "vitest";
import { OnlinePill, onlineLabel } from "../src/ui/onlineCount.ts";
import { MpClient, type SocketLike } from "../src/net/mpClient.ts";
import { PROTOCOL_VERSION } from "../src/net/protocol.ts";
import { messages } from "../src/ui/locale.ts";

class FakeSocket implements SocketLike {
  binaryType: BinaryType = "blob";
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  send(): void {}
  close(code = 1000): void { this.onclose?.({ code }); }
  open(): void { this.onopen?.({}); }
  push(data: unknown): void { this.onmessage?.({ data }); }
}

describe("onlineLabel", () => {
  it("formats the count", () => {
    expect(onlineLabel(true, 12, "Online: {n}")).toBe("Online: 12");
  });
  it("shows nothing offline or without a sane count", () => {
    expect(onlineLabel(false, 12, "Online: {n}")).toBeNull();
    expect(onlineLabel(true, 0, "Online: {n}")).toBeNull();
    expect(onlineLabel(true, -3, "Online: {n}")).toBeNull();
    expect(onlineLabel(true, 2.5, "Online: {n}")).toBeNull();
    expect(onlineLabel(true, Number.NaN, "Online: {n}")).toBeNull();
  });
});

describe("OnlinePill", () => {
  const make = (): HTMLElement => {
    const el = { hidden: true, textContent: "", querySelector: () => null } as unknown as HTMLElement;
    return el;
  };
  it("touches the DOM only when the text changes", () => {
    const el = make();
    const pill = new OnlinePill(el);
    expect(pill.update(null)).toBe(true);
    expect(pill.update(null)).toBe(false);
    expect(el.hidden).toBe(true);
    expect(pill.update("Online: 3")).toBe(true);
    expect(pill.update("Online: 3")).toBe(false);
    expect(el.hidden).toBe(false);
    expect(el.textContent).toBe("Online: 3");
    expect(pill.update("Online: 4")).toBe(true);
    expect(pill.update(null)).toBe(true);
    expect(el.hidden).toBe(true);
  });
});

describe("locale", () => {
  it("has the string in English and French with the placeholder", () => {
    for (const lang of ["en", "fr"] as const) expect(messages[lang].onlinePlayers).toContain("{n}");
  });
});

describe("MpClient.onlineCount", () => {
  it("is 0 until joined, reads the welcome, follows online messages, ignores junk", () => {
    let sock!: FakeSocket;
    const mp = new MpClient({ open: () => (sock = new FakeSocket()) });
    mp.connect("http://localhost:1", "");
    sock.open();
    expect(mp.onlineCount()).toBe(0);
    const say = (m: object): void => sock.push(JSON.stringify(m));
    say({ t: "welcome", v: PROTOCOL_VERSION, id: 1, room: "campus", peers: [], online: 7 });
    expect(mp.onlineCount()).toBe(7);
    say({ t: "online", n: 9 });
    expect(mp.onlineCount()).toBe(9);
    say({ t: "online", n: "x" });
    expect(mp.onlineCount()).toBe(0);
    say({ t: "welcome", v: PROTOCOL_VERSION, id: 1, room: "campus", peers: [] });
    expect(mp.onlineCount()).toBe(0);
    say({ t: "online", n: 3 });
    expect(mp.onlineCount()).toBe(3);
    mp.disconnect();
    expect(mp.onlineCount()).toBe(0);
  });
});
