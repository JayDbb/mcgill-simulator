/** The server accepts an activity's top speed, relays the code, and drops unknown codes. */
import { afterEach, describe, expect, it } from "vitest";
import { ACTIVITY } from "../src/player/poseActivity.ts";
import { PEER_ID_BYTES } from "../src/net/protocol.ts";
import { pose, startServer, type TestServer } from "./server-helpers.ts";

let server: TestServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

async function pair() {
  server = await startServer();
  const s = server;
  const a = await s.join(await s.present());
  const b = await s.join(await s.present());
  await a.next();
  return { s, a, b };
}

describe("pose activity on the gateway", () => {
  it("accepts ski speed with the ski code and rejects it on foot", async () => {
    const { s, a, b } = await pair();
    const step = async (x: number, activity: number) => {
      s.clock.now += 1000;
      a.ws.send(pose(x, 0, {}, activity));
      const replies = await a.sync();
      await b.sync();
      return replies;
    };
    await step(0, ACTIVITY.skiDownhill);
    // 20 m in one second: above sprint x 1.35, below ski x 1.35.
    expect(await step(20, ACTIVITY.skiDownhill)).toEqual([]);
    expect(b.frames).toHaveLength(2);
    expect(b.frames[1]![PEER_ID_BYTES + 12]).toBe(ACTIVITY.skiDownhill);
  });

  it("rejects ski speed on foot", async () => {
    const { s, a, b } = await pair();
    a.ws.send(pose(0, 0));
    await a.sync();
    s.clock.now += 1000;
    a.ws.send(pose(20, 0));
    expect(await a.sync()).toEqual([{ t: "error", code: "implausible-movement" }]);
    await b.sync();
    expect(b.frames).toHaveLength(1);
  });

  it("rejects a teleport during a ski", async () => {
    const { s, a, b } = await pair();
    a.ws.send(pose(0, 0, {}, ACTIVITY.skiDownhill));
    await a.sync();
    s.clock.now += 500;
    a.ws.send(pose(150, 0, {}, ACTIVITY.skiDownhill));
    expect(await a.sync()).toEqual([{ t: "error", code: "implausible-movement" }]);
    await b.sync();
    expect(b.frames).toHaveLength(1);
  });

  it("relays unknown activity codes as none", async () => {
    const { a, b } = await pair();
    const bytes = pose(0, 0);
    bytes[12] = 200;
    a.ws.send(bytes);
    await a.sync();
    await b.sync();
    expect(b.frames).toHaveLength(1);
    expect(b.frames[0]![PEER_ID_BYTES + 12]).toBe(0);
  });
});
