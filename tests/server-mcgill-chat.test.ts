/** FEAT-306: McGill chat eligibility and guest presence. */
import { afterEach, describe, expect, it } from "vitest";
import { mcgillEligibilityFromEmail } from "../server/mcgillEmail.ts";
import { campusBounds } from "../src/core/coords.ts";
import { PEER_ID_BYTES } from "../src/net/protocol.ts";
import { decodePose, POSE_BYTES } from "../src/player/poseCodec.ts";
import { pose, startServer, type TestServer } from "./server-helpers.ts";

let server: TestServer | undefined;
const start = async (...args: Parameters<typeof startServer>): Promise<TestServer> => (server = await startServer(...args));
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe("FEAT-306.1 McGill email domains", () => {
  it("accepts only @mcgill.ca and @mail.mcgill.ca after trim and lowercase", () => {
    expect(mcgillEligibilityFromEmail("Ada@McGill.CA")).toBe("verified");
    expect(mcgillEligibilityFromEmail("  bob@mail.mcgill.ca ")).toBe("verified");
    expect(mcgillEligibilityFromEmail("x@alumni.mcgill.ca")).toBe("unverified");
    expect(mcgillEligibilityFromEmail("x@gmail.com")).toBe("unverified");
    expect(mcgillEligibilityFromEmail("x@mcgill.ca.evil.test")).toBe("unverified");
  });
});

describe("FEAT-306.2 guest presence", () => {
  it("lets a guest see and be seen by another peer", async () => {
    const s = await start();
    const guestA = await s.socket({ Origin: "http://localhost:5173" });
    guestA.sendJson({ t: "hello", v: 1, token: "", room: "campus" });
    const welcomeA = await guestA.next();
    expect(welcomeA).toMatchObject({ t: "welcome", room: "campus", peers: [] });
    guestA.welcome = welcomeA as typeof guestA.welcome;

    const guestB = await s.socket({ Origin: "http://localhost:5173" });
    guestB.sendJson({ t: "hello", v: 1, token: "", room: "campus", name: "Bo", look: "c.teal.Bo" });
    const welcomeB = await guestB.next();
    expect(welcomeB).toMatchObject({
      t: "welcome",
      peers: [{ id: guestA.welcome.id }],
    });
    guestB.welcome = welcomeB as typeof guestB.welcome;
    expect(await guestA.next()).toMatchObject({
      t: "join",
      peer: { id: guestB.welcome.id, name: "Bo", look: "c.teal.Bo" },
    });

    guestB.sendJson({ t: "profile", name: "Bo", look: "c.violet.Bo" });
    expect(await guestA.next()).toMatchObject({
      t: "join",
      peer: { id: guestB.welcome.id, name: "Bo", look: "c.violet.Bo" },
    });

    guestA.ws.send(pose(10, -20));
    await guestA.sync();
    await guestB.sync();
    expect(guestB.frames).toHaveLength(1);
    const frame = guestB.frames[0]!;
    expect(frame.length).toBe(PEER_ID_BYTES + POSE_BYTES);
    expect(frame.readUInt32LE(0)).toBe(guestA.welcome.id);
    expect(decodePose(frame.subarray(PEER_ID_BYTES), campusBounds())!.position.x).toBeCloseTo(10, 1);

    guestA.sendJson({ t: "g", text: "hello from the gate" });
    expect(await guestA.next()).toMatchObject({ t: "g", from: guestA.welcome.id, text: "hello from the gate" });
    expect(await guestB.next()).toMatchObject({ t: "g", from: guestA.welcome.id, text: "hello from the gate" });
  });
});

describe("FEAT-306.3 chat eligibility", () => {
  it("refuses chat from a non-McGill session", async () => {
    const s = await start();
    const client = await s.signIn("person@gmail.com");
    expect(client.user.mcgillEligibility).toBe("unverified");
    const nearby = await s.request("POST", "/api/chat?scope=nearby", {
      token: client.token,
      body: { scope: "nearby", text: "hello lawn", x: 0, z: 0 },
    });
    expect(nearby.status).toBe(403);
    expect(nearby.body.error).toBe("eligibility-required");
    const campus = await s.request("POST", "/api/chat?scope=campus", {
      token: client.token,
      body: { scope: "campus", text: "hello campus", x: 0, z: 0 },
    });
    expect(campus.status).toBe(403);
    expect(campus.body.error).toBe("eligibility-required");
  });

  it("lets @mcgill.ca and @mail.mcgill.ca chat in nearby and campus", async () => {
    const s = await start();
    for (const [email, label] of [["ada@mcgill.ca", "ada"], ["Bob@Mail.McGill.CA", "bob"]] as const) {
      const client = await s.signIn(email);
      expect(client.user.mcgillEligibility).toBe("verified");
      const nearby = await s.request("POST", "/api/chat?scope=nearby", {
        token: client.token,
        body: { scope: "nearby", text: `hi from ${label}`, x: 1, z: 2 },
      });
      expect(nearby.status).toBe(201);
      expect(nearby.body.message.text).toContain("hi from");
      const campus = await s.request("POST", "/api/chat?scope=campus", {
        token: client.token,
        body: { scope: "campus", text: `campus from ${label}`, x: 0, z: 0 },
      });
      expect(campus.status).toBe(201);
      expect(campus.body.message.scope).toBe("campus");
    }
  });
});
