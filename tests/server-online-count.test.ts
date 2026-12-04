/** The "Online: N" count: the welcome carries it, the heartbeat announces changes, and it is only a number. */
import { afterEach, describe, expect, it } from "vitest";
import { startServer, type TestServer } from "./server-helpers.ts";

let server: TestServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("online count", () => {
  it("counts every room in the welcome, yourself included", async () => {
    server = await startServer();
    const s = server;
    const a = await s.join(await s.present());
    expect(a.welcome.online).toBe(1);
    const b = await s.join(await s.present(), "other-room");
    expect(b.welcome.online).toBe(2);
    expect(Object.keys(b.welcome).sort()).toEqual(["caps", "id", "online", "peers", "room", "t", "v"]);
  });

  it("announces a changed count at the heartbeat, to every room, and only then", async () => {
    server = await startServer({}, { heartbeatMs: 40 });
    const s = server;
    const a = await s.join(await s.present());
    const first = await a.next();
    expect(first).toEqual({ t: "online", n: 1 });
    const b = await s.join(await s.present(), "other-room");
    const second = await a.next();
    expect(second).toEqual({ t: "online", n: 2 });
    b.ws.close();
    expect(await a.next()).toEqual({ t: "online", n: 1 });
  });
});
