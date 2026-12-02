/** FEAT-301.6: Online tab preference and title count formatting. */
import { describe, expect, it } from "vitest";
import { DEFAULT_ONLINE_SETTINGS, loadOnlineSettings, saveOnlineSettings } from "../src/ui/onlineSettings.ts";
import { formatOnlineCount, titleStatusOrigin, type TitleOnlineSnapshot } from "../src/ui/titleOnline.ts";
import { installStorage } from "./social-helpers.ts";

describe("FEAT-301.6 online settings", () => {
  it("defaults to showing players and persists hidePlayers", () => {
    installStorage();
    expect(loadOnlineSettings()).toEqual(DEFAULT_ONLINE_SETTINGS);
    expect(saveOnlineSettings({ hidePlayers: true })).toEqual({ hidePlayers: true });
    expect(loadOnlineSettings()).toEqual({ hidePlayers: true });
  });

  it("formats a live title count and hides failed or disabled status", () => {
    const t = (): string => "{n} online";
    const live: TitleOnlineSnapshot = { enabled: true, online: 12 };
    expect(formatOnlineCount(live, t)).toBe("12 online");
    expect(formatOnlineCount(null, t)).toBeNull();
  });

  it("asks the hosted page's own origin for the title count (INF-306.8)", () => {
    installStorage();
    expect(titleStatusOrigin("campus.example", "https://campus.example")).toBe("https://campus.example");
    expect(titleStatusOrigin("localhost", "http://localhost:5173")).toBeNull();
    localStorage.setItem(
      "mcgill.social.v1",
      JSON.stringify({ enabled: true, serverUrl: "http://127.0.0.1:8787" }),
    );
    expect(titleStatusOrigin("localhost", "http://localhost:5173")).toBe("http://127.0.0.1:8787");
  });
});
