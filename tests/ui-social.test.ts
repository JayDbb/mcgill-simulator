/** SEC-302.3 and SEC-303.1: the parts of the account and safety panel that need no server. */
import { readdirSync, readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { createRequest } from "../src/ui/social/api.ts";
import { loadSocialConfig, loopbackOrigin, pagePresenceOrigin, saveSocialConfig } from "../src/ui/social/config.ts";
import { SocialController, signInToken } from "../src/ui/social/controller.ts";
import { takeSignInFragment } from "../src/ui/social/panel.ts";
import { errorMessage, socialEnglish, socialFrench } from "../src/ui/social/strings.ts";
import { installStorage } from "./social-helpers.ts";

const TOKEN = "a".repeat(43);

describe("off by default", () => {
  beforeEach(() => installStorage());

  it("makes no request until the player turns the features on", async () => {
    const contacted: string[] = [];
    const controller = new SocialController((origin) => async () => {
      contacted.push(origin);
      return {};
    });
    expect(controller.state().phase).toBe("off");
    await controller.refresh();
    await controller.requestLink("a@example.test", true);
    await controller.signIn(TOKEN);
    await controller.signOut();
    await controller.disable();
    expect(contacted).toEqual([]);
    expect(controller.sessionToken()).toBeNull();
  });

  it("ignores a saved session while off, and a saved non-local address", async () => {
    localStorage.setItem("mcgill.social.v1", JSON.stringify({ enabled: true, serverUrl: "https://evil.example" }));
    expect(loadSocialConfig()).toEqual({ enabled: false, serverUrl: "" });
    saveSocialConfig({ enabled: false, serverUrl: "http://127.0.0.1:8787" });
    sessionStorage.setItem("mcgill.social.session.v1", JSON.stringify({ origin: "http://127.0.0.1:8787", token: TOKEN }));
    const controller = new SocialController(() => async () => {
      throw new Error("must not be called");
    });
    await controller.refresh();
    expect(controller.state().phase).toBe("off");
  });

  it("stays off when storage is unavailable or damaged", () => {
    localStorage.setItem("mcgill.social.v1", "{not json");
    expect(loadSocialConfig()).toEqual({ enabled: false, serverUrl: "" });
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: undefined });
    expect(loadSocialConfig()).toEqual({ enabled: false, serverUrl: "" });
  });
});

describe("only a server on this computer", () => {
  it("accepts loopback origins and normalises them", () => {
    expect(loopbackOrigin(" http://127.0.0.1:8787/ ")).toBe("http://127.0.0.1:8787");
    expect(loopbackOrigin("http://localhost:8787")).toBe("http://localhost:8787");
    expect(loopbackOrigin("http://[::1]:8787")).toBe("http://[::1]:8787");
  });

  it.each([
    "",
    "127.0.0.1:8787",
    "https://example.com",
    "http://localhost.example.com:8787",
    "http://127.0.0.1.nip.io",
    "http://127.0.0.1@example.com",
    "http://user:pass@127.0.0.1:8787",
    "http://192.168.1.2:8787",
    "http://0.0.0.0:8787",
    "ws://127.0.0.1:8787",
    "javascript:alert(1)",
    "http://127.0.0.1:8787/api",
    "http://127.0.0.1:8787/?token=x",
    "http://127.0.0.1:8787/#x",
  ])("refuses %s", (url) => {
    expect(loopbackOrigin(url)).toBeNull();
  });

  it("uses only the page origin on a hosted copy (INF-306.8)", () => {
    expect(pagePresenceOrigin("campus.example", "https://campus.example", "http://127.0.0.1:8787")).toBe(
      "https://campus.example",
    );
    expect(pagePresenceOrigin("campus.example", "https://campus.example", "https://evil.example")).toBe(
      "https://campus.example",
    );
    expect(pagePresenceOrigin("localhost", "http://localhost:5173", "http://127.0.0.1:8787")).toBe(
      "http://127.0.0.1:8787",
    );
    expect(pagePresenceOrigin("localhost", "http://localhost:5173", "https://evil.example")).toBeNull();
    expect(pagePresenceOrigin("campus.example", "https://other.example", "")).toBeNull();
  });

  it("sends requests without cookies, referrer or redirects, with the token only in a header", async () => {
    const calls: [string, RequestInit][] = [];
    const request = createRequest("http://127.0.0.1:1", async (url, init) => {
      calls.push([String(url), init!]);
      return new Response('{"ok":true}');
    });
    await request("GET", "/api/me", { token: TOKEN });
    const [url, init] = calls[0]!;
    expect(url).toBe("http://127.0.0.1:1/api/me");
    expect(init).toMatchObject({ credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", cache: "no-store" });
    expect(init.headers).toEqual({ Authorization: `Bearer ${TOKEN}` });
  });

  it("turns failures into codes that carry no request data", async () => {
    const answer = (response: () => Response | Promise<Response>) =>
      createRequest("http://127.0.0.1:1", async () => response())("POST", "/api/auth/verify", { body: { token: TOKEN } });
    await expect(answer(() => Promise.reject(new TypeError(`failed ${TOKEN}`)))).rejects.toMatchObject({ code: "unreachable", message: "unreachable" });
    await expect(answer(() => new Response("<html>"))).rejects.toMatchObject({ code: "bad-response" });
    await expect(answer(() => new Response('{"error":"rate-limited"}', { status: 429 }))).rejects.toMatchObject({ code: "rate-limited" });
    await expect(answer(() => new Response("null", { status: 500 }))).rejects.toMatchObject({ code: "bad-response" });
    // Server text is never shown, not even as a lookup into Object's own names.
    for (const code of ["<img src=x>", "toString", "__proto__"]) expect(errorMessage(code)).toBe("socialErrorGeneric");
  });
});

describe("sign-in links", () => {
  it("reads a pasted link or bare token and nothing else", () => {
    expect(signInToken(` http://localhost:5173/#signin=${TOKEN} `)).toBe(TOKEN);
    expect(signInToken(TOKEN)).toBe(TOKEN);
    expect(signInToken("http://localhost:5173/")).toBeNull();
    expect(signInToken(`#signin=${TOKEN}&x=1`)).toBeNull();
    expect(signInToken("short")).toBeNull();
  });

  it("takes the token out of the address bar, and leaves other fragments alone", () => {
    const replaced: string[] = [];
    const history = { state: null, replaceState: (_s: unknown, _t: string, url?: string | URL | null) => void replaced.push(String(url)) };
    const at = { pathname: "/game/", search: "?life=1", hash: `#signin=${TOKEN}` };
    expect(takeSignInFragment(at, history)).toBe(TOKEN);
    expect(takeSignInFragment({ ...at, hash: "#signin=bad" }, history)).toBeNull();
    expect(takeSignInFragment({ ...at, hash: "#other" }, history)).toBeNull();
    expect(replaced).toEqual(["/game/?life=1", "/game/?life=1"]);
  });
});

describe("panel source rules", () => {
  const folder = new URL("../src/ui/social/", import.meta.url);
  const sources = readdirSync(folder).filter((f) => f.endsWith(".ts"))
    .map((f) => [f, readFileSync(new URL(f, folder), "utf8")] as const);

  it("never parses text as HTML and never logs", () => {
    expect(sources.length).toBeGreaterThan(4);
    for (const [file, source] of sources) {
      expect([file, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|console\./.test(source)]).toEqual([file, false]);
    }
  });

  it("has English and French for every message, without claiming McGill verification", () => {
    expect(Object.keys(socialFrench).sort()).toEqual(Object.keys(socialEnglish).sort());
    for (const text of [...Object.values(socialEnglish), ...Object.values(socialFrench)]) expect(text.trim()).not.toBe("");
    expect(socialEnglish.socialDisclaimer).toContain("does not verify McGill affiliation");
    expect(socialFrench.socialDisclaimer).toContain("ne vérifie aucune affiliation");
  });
});
